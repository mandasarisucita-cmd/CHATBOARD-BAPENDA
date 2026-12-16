import fs from 'fs';
import path from 'path';
import { getKnowledgeBaseRootDir, loadAndValidateManifest } from '@/lib/kb/manifest';
import { extractDocumentFromManifest } from '@/lib/parsers';

function loadLocalEnv() {
  for (const file of ['.env.local', '.env']) {
    const full = path.join(process.cwd(), file);
    if (fs.existsSync(full) && typeof process.loadEnvFile === 'function') {
      try {
        process.loadEnvFile(full);
      } catch {
        // Abaikan jika env file tidak terbaca
      }
    }
  }
}

async function main() {
  loadLocalEnv();
  const args = new Set(process.argv.slice(2));
  const enableOcr = args.has('--ocr');
  const includeUnpublished = args.has('--all');

  const kbRoot = getKnowledgeBaseRootDir();
  const { manifest, errors } = loadAndValidateManifest(kbRoot);
  if (errors.length > 0) {
    console.error('❌ Validasi manifest menemukan error:');
    errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }

  const targets = includeUnpublished
    ? manifest.documents
    : manifest.documents.filter((d) => d.status === 'Published');

  console.log(`📄 Mengekstrak ${targets.length} dokumen (OCR=${enableOcr ? 'ON' : 'OFF'})...`);

  const extractedResults = [];
  const failures: Array<{ documentId: string; error: string }> = [];

  for (const entry of targets) {
    try {
      const extracted = await extractDocumentFromManifest(entry, kbRoot, { enableOcr });
      extractedResults.push({
        documentId: entry.documentId,
        title: entry.title,
        format: entry.format,
        accessMode: entry.accessMode,
        status: entry.status,
        sectionsCount: extracted.sections.length,
        rawCharacterCount: extracted.rawCharacterCount,
        ocrApplied: extracted.ocrApplied,
        warnings: extracted.warnings,
      });
      console.log(
        `  ✅ ${entry.documentId} [${entry.format}] -> ${extracted.sections.length} bagian, ${extracted.rawCharacterCount} karakter${extracted.ocrApplied ? ' (OCR)' : ''}`
      );
      for (const w of extracted.warnings) {
        console.warn(`     ⚠️ ${w}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failures.push({ documentId: entry.documentId, error: msg });
      console.error(`  ❌ ${entry.documentId}: ${msg}`);
    }
  }

  console.log(`\nRingkasan ekstraksi: ${extractedResults.length} berhasil, ${failures.length} gagal.`);
  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('❌ Fatal error pada extract-documents:', err);
  process.exit(1);
});
