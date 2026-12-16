import fs from 'fs';
import path from 'path';
import type { KnowledgeIndex } from '@/types/kb';
import { getKnowledgeBaseRootDir, loadAndValidateManifest } from './manifest';

export interface ValidationSummary {
  ok: boolean;
  manifestDocuments: number;
  publishedDocuments: number;
  unpublishedDocuments: number;
  indexPresent: boolean;
  indexedChunks: number;
  errors: string[];
  warnings: string[];
}

/**
 * Memvalidasi manifest, keberadaan file sumber, serta konsistensi kb-index.json jika sudah tersedia.
 */
export function validateKnowledgeBase(options: { requireIndex?: boolean } = {}): ValidationSummary {
  const kbRoot = getKnowledgeBaseRootDir();
  const warnings: string[] = [];
  const errors: string[] = [];

  const { manifest, errors: manifestErrors } = loadAndValidateManifest(kbRoot);
  errors.push(...manifestErrors);

  const publishedDocs = manifest.documents.filter((d) => d.status === 'Published');
  const unpublishedDocs = manifest.documents.filter((d) => d.status !== 'Published');

  const indexPath = path.join(process.cwd(), 'src', 'generated', 'kb-index.json');
  const indexPresent = fs.existsSync(indexPath);
  let indexedChunks = 0;

  if (!indexPresent) {
    const msg = 'File generated index src/generated/kb-index.json belum ada. Jalankan npm run kb:build.';
    if (options.requireIndex) {
      errors.push(msg);
    } else {
      warnings.push(msg);
    }
  } else {
    const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as KnowledgeIndex;
    indexedChunks = index.chunks.length;

    if (index.dimensions <= 0) {
      errors.push('Dimensi embedding pada kb-index.json tidak valid.');
    }

    if (index.embeddingProvider === 'local-hash-dev-fallback') {
      warnings.push(
        'kb-index.json saat ini menggunakan local-hash-dev-fallback. Set GEMINI_API_KEY lalu jalankan npm run kb:build untuk embedding gemini-embedding-001.'
      );
    }

    for (const chunk of index.chunks) {
      if (chunk.status !== 'Published') {
        errors.push(`Pelanggaran kebijakan: chunk ${chunk.chunkId} berasal dari dokumen berstatus ${chunk.status}.`);
      }
      if (!Array.isArray(chunk.embedding) || chunk.embedding.length !== index.dimensions) {
        errors.push(
          `Dimensi embedding chunk ${chunk.chunkId} (${chunk.embedding?.length ?? 0}) tidak cocok dengan ${index.dimensions}.`
        );
      }
      if (chunk.embedding.some((v) => !Number.isFinite(v))) {
        errors.push(`Chunk ${chunk.chunkId} mengandung nilai embedding non-finite (NaN/Infinity).`);
      }
    }

    const indexedDocIds = new Set(index.chunks.map((c) => c.documentId));
    for (const doc of publishedDocs) {
      if (!indexedDocIds.has(doc.documentId)) {
        errors.push(`Dokumen Published ${doc.documentId} tidak memiliki chunk di kb-index.json.`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    manifestDocuments: manifest.documents.length,
    publishedDocuments: publishedDocs.length,
    unpublishedDocuments: unpublishedDocs.length,
    indexPresent,
    indexedChunks,
    errors,
    warnings,
  };
}
