import { validateKnowledgeBase } from '@/lib/kb/validator';

function main() {
  const requireIndex = process.argv.includes('--require-index');
  const summary = validateKnowledgeBase({ requireIndex });

  console.log('=== VALIDASI KNOWLEDGE BASE BAPENDA DELI SERDANG ===');
  console.log(`Total dokumen manifest : ${summary.manifestDocuments}`);
  console.log(`Dokumen Published      : ${summary.publishedDocuments}`);
  console.log(`Dokumen Non-Published  : ${summary.unpublishedDocuments}`);
  console.log(`Index tersedia         : ${summary.indexPresent ? 'Ya' : 'Belum'}`);
  console.log(`Total chunks terindeks : ${summary.indexedChunks}`);

  for (const w of summary.warnings) {
    console.warn(`⚠️ ${w}`);
  }

  if (!summary.ok) {
    console.error('❌ Validasi gagal:');
    for (const e of summary.errors) {
      console.error(`  - ${e}`);
    }
    process.exit(1);
  }

  console.log('✅ Validasi Knowledge Base berhasil tanpa error.');
}

main();
