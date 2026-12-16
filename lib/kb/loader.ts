import fs from 'fs';
import path from 'path';
import type { KnowledgeBuildReport, KnowledgeIndex } from '@/types/kb';

let cachedIndex: KnowledgeIndex | null = null;
let cachedReport: KnowledgeBuildReport | null = null;

function isDeployPublicOnly(): boolean {
  return process.env.DEPLOY_PUBLIC_ONLY === 'true';
}

/**
 * Memuat knowledge index JSON yang dibundel bersama aplikasi (hanya berjalan di server).
 */
export function loadKnowledgeIndex(): KnowledgeIndex {
  if (cachedIndex) {
    return cachedIndex;
  }

  const indexPath = path.join(process.cwd(), 'src', 'generated', 'kb-index.json');
  if (!fs.existsSync(indexPath)) {
    throw new Error(
      'Knowledge index (src/generated/kb-index.json) belum dibuat. Jalankan "npm run kb:build" terlebih dahulu.'
    );
  }

  const raw = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as KnowledgeIndex;

  if (isDeployPublicOnly()) {
    cachedIndex = {
      ...raw,
      documents: raw.documents.filter((d) => d.accessMode === 'PUBLIC'),
      chunks: raw.chunks.filter((c) => c.accessMode === 'PUBLIC'),
    };
  } else {
    cachedIndex = raw;
  }

  return cachedIndex;
}

/**
 * Memuat laporan hasil pemrosesan build knowledge base terakhir.
 */
export function loadKnowledgeBuildReport(): KnowledgeBuildReport | null {
  if (cachedReport) {
    return cachedReport;
  }

  const reportPath = path.join(process.cwd(), 'src', 'generated', 'kb-build-report.json');
  if (!fs.existsSync(reportPath)) {
    return null;
  }

  const raw = JSON.parse(fs.readFileSync(reportPath, 'utf8')) as KnowledgeBuildReport;
  if (isDeployPublicOnly()) {
    cachedReport = {
      ...raw,
      documents: raw.documents.filter((d) => d.accessMode === 'PUBLIC'),
    };
  } else {
    cachedReport = raw;
  }

  return cachedReport;
}

export function clearKnowledgeCache(): void {
  cachedIndex = null;
  cachedReport = null;
}
