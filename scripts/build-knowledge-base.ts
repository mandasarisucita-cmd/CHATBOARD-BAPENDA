import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  DocumentProcessingRecord,
  KnowledgeBuildReport,
  KnowledgeChunk,
  KnowledgeIndex,
} from '@/types/kb';
import {
  chunkExtractedDocument,
  DEFAULT_OVERLAP_TOKENS,
  DEFAULT_TARGET_TOKENS,
} from '@/lib/chunking/chunker';
import { getGeminiConfig } from '@/lib/gemini/client';
import { embedTextWithGemini, generateLocalHashEmbedding } from '@/lib/gemini/embedding';
import { getKnowledgeBaseRootDir, loadAndValidateManifest } from '@/lib/kb/manifest';
import { validateKnowledgeBase } from '@/lib/kb/validator';
import { extractDocumentFromManifest } from '@/lib/parsers';

function loadLocalEnv() {
  for (const file of ['.env.local', '.env']) {
    const full = path.join(process.cwd(), file);
    if (fs.existsSync(full) && typeof process.loadEnvFile === 'function') {
      try {
        process.loadEnvFile(full);
      } catch {
        // Abaikan
      }
    }
  }
}

function computeFileChecksum(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

async function main() {
  loadLocalEnv();
  const args = new Set(process.argv.slice(2));
  const enableOcr = args.has('--ocr');
  const allowLocalFallback =
    args.has('--allow-local-fallback') || process.env.KB_EMBEDDING_PROVIDER === 'local-hash';

  const geminiConfig = getGeminiConfig();
  const useGemini = geminiConfig.hasApiKey;

  if (!useGemini && !allowLocalFallback) {
    console.error(
      '❌ GEMINI_API_KEY belum diset. Set GEMINI_API_KEY di .env.local untuk membuat embedding gemini-embedding-001 (768 dimensi), atau jalankan "npm run kb:build:dev" untuk pengujian offline dengan local-hash fallback.'
    );
    process.exit(1);
  }

  const kbRoot = getKnowledgeBaseRootDir();
  console.log('1️⃣ Membaca & memvalidasi manifest.json...');
  const { manifest, errors: manifestErrors } = loadAndValidateManifest(kbRoot);
  if (manifestErrors.length > 0) {
    console.error('❌ Validasi manifest gagal:');
    manifestErrors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }

  const embeddingProvider = useGemini ? 'gemini' : 'local-hash-dev-fallback';
  const embeddingModel = useGemini ? geminiConfig.embeddingModel : 'local-hash-768-dev';
  const dimensions = geminiConfig.embeddingDimensions;

  console.log(
    `2️⃣ Memulai pipeline pemrosesan (${manifest.documents.length} dokumen, provider=${embeddingProvider}, model=${embeddingModel}, dim=${dimensions})...`
  );

  const processingRecords: DocumentProcessingRecord[] = [];
  const allChunks: KnowledgeChunk[] = [];
  const failures: Array<{ documentId: string; sourcePath: string; error: string }> = [];
  const nowIso = new Date().toISOString();

  for (const entry of manifest.documents) {
    const fullPath = path.resolve(kbRoot, entry.sourcePath);
    const checksum = fs.existsSync(fullPath) ? computeFileChecksum(fullPath) : undefined;

    if (entry.status !== 'Published') {
      console.log(`  ⏭️ Lewati ${entry.documentId} (status: ${entry.status})`);
      processingRecords.push({
        documentId: entry.documentId,
        title: entry.title,
        category: entry.category,
        accessMode: entry.accessMode,
        documentNumber: entry.documentNumber,
        version: entry.version,
        effectiveDate: entry.effectiveDate,
        status: entry.status,
        workUnit: entry.workUnit,
        format: entry.format,
        sourcePath: entry.sourcePath,
        processingStatus: 'skipped-unpublished',
        reason: `Status dokumen adalah "${entry.status}" (hanya dokumen Published yang diindeks).`,
        chunkCount: 0,
        ocrApplied: false,
        extractedCharacters: 0,
        updatedAt: nowIso,
        checksum,
      });
      continue;
    }

    try {
      const extracted = await extractDocumentFromManifest(entry, kbRoot, { enableOcr });
      const rawChunks = chunkExtractedDocument(entry, extracted, {
        targetTokens: DEFAULT_TARGET_TOKENS,
        overlapTokens: DEFAULT_OVERLAP_TOKENS,
      });

      if (rawChunks.length === 0) {
        throw new Error('Dokumen tidak menghasilkan chunk.');
      }

      const embeddedChunks: KnowledgeChunk[] = [];
      for (const chunk of rawChunks) {
        const textToEmbed = [
          `Dokumen: ${chunk.documentTitle} (${chunk.documentNumber})`,
          chunk.section ? `Bagian: ${chunk.section}` : '',
          chunk.content,
        ]
          .filter(Boolean)
          .join('\n');

        const embedding = useGemini
          ? (await embedTextWithGemini(textToEmbed, 'RETRIEVAL_DOCUMENT')).embedding
          : generateLocalHashEmbedding(textToEmbed, dimensions);

        embeddedChunks.push({
          ...chunk,
          embedding,
        });
      }

      allChunks.push(...embeddedChunks);
      processingRecords.push({
        documentId: entry.documentId,
        title: entry.title,
        category: entry.category,
        accessMode: entry.accessMode,
        documentNumber: entry.documentNumber,
        version: entry.version,
        effectiveDate: entry.effectiveDate,
        status: entry.status,
        workUnit: entry.workUnit,
        format: entry.format,
        sourcePath: entry.sourcePath,
        processingStatus: 'indexed',
        chunkCount: embeddedChunks.length,
        ocrApplied: extracted.ocrApplied,
        extractedCharacters: extracted.rawCharacterCount,
        updatedAt: nowIso,
        checksum,
        warnings: extracted.warnings,
      });

      console.log(
        `  ✅ ${entry.documentId} (${entry.accessMode}) -> ${embeddedChunks.length} chunks, ${extracted.rawCharacterCount} chars`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({
        documentId: entry.documentId,
        sourcePath: entry.sourcePath,
        error: message,
      });
      processingRecords.push({
        documentId: entry.documentId,
        title: entry.title,
        category: entry.category,
        accessMode: entry.accessMode,
        documentNumber: entry.documentNumber,
        version: entry.version,
        effectiveDate: entry.effectiveDate,
        status: entry.status,
        workUnit: entry.workUnit,
        format: entry.format,
        sourcePath: entry.sourcePath,
        processingStatus: 'failed',
        reason: message,
        chunkCount: 0,
        ocrApplied: false,
        extractedCharacters: 0,
        updatedAt: nowIso,
        checksum,
      });
      console.error(`  ❌ Gagal memproses ${entry.documentId}: ${message}`);
    }
  }

  const generatedDir = path.join(process.cwd(), 'src', 'generated');
  fs.mkdirSync(generatedDir, { recursive: true });

  const kbIndex: KnowledgeIndex = {
    schemaVersion: manifest.schemaVersion,
    generatedAt: nowIso,
    embeddingModel,
    embeddingProvider,
    dimensions,
    chunkConfig: {
      targetTokens: DEFAULT_TARGET_TOKENS,
      overlapTokens: DEFAULT_OVERLAP_TOKENS,
    },
    documents: processingRecords,
    chunks: allChunks,
  };

  const report: KnowledgeBuildReport = {
    generatedAt: nowIso,
    embeddingModel,
    embeddingProvider,
    dimensions,
    totalManifestDocuments: manifest.documents.length,
    indexedDocuments: processingRecords.filter((d) => d.processingStatus === 'indexed').length,
    skippedUnpublished: processingRecords.filter((d) => d.processingStatus === 'skipped-unpublished').length,
    failedDocuments: failures.length,
    totalChunks: allChunks.length,
    failures,
    documents: processingRecords,
  };

  fs.writeFileSync(path.join(generatedDir, 'kb-index.json'), JSON.stringify(kbIndex, null, 2), 'utf8');
  fs.writeFileSync(path.join(generatedDir, 'kb-build-report.json'), JSON.stringify(report, null, 2), 'utf8');

  console.log('3️⃣ Memvalidasi hasil build index...');
  const validation = validateKnowledgeBase({ requireIndex: true });
  for (const w of validation.warnings) {
    console.warn(`  ⚠️ ${w}`);
  }
  if (!validation.ok || failures.length > 0) {
    validation.errors.forEach((e) => console.error(`  ❌ ${e}`));
    process.exit(1);
  }

  console.log(
    `✅ Knowledge Base selesai dibangun: ${report.indexedDocuments} dokumen diindeks, ${report.skippedUnpublished} dilewati (non-Published), ${report.totalChunks} chunks.`
  );
}

main().catch((err) => {
  console.error('❌ Fatal error pada build-knowledge-base:', err);
  process.exit(1);
});
