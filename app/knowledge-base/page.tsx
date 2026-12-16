import React from 'react';
import { getServerSession } from '@/lib/access-control/auth';
import { filterDocumentsForViewer } from '@/lib/access-control/policy';
import { loadKnowledgeIndex } from '@/lib/kb/loader';
import { KnowledgeDashboard } from '@/components/kb/KnowledgeDashboard';

export const dynamic = 'force-dynamic';

export default async function KnowledgeBasePage() {
  const session = await getServerSession();

  try {
    const index = loadKnowledgeIndex();
    const visibleDocs = filterDocumentsForViewer(index.documents, session);

    return (
      <KnowledgeDashboard
        documents={visibleDocs}
        generatedAt={index.generatedAt}
        embeddingModel={index.embeddingModel}
        embeddingProvider={index.embeddingProvider}
        dimensions={index.dimensions}
        viewerRole={session?.role ?? 'PUBLIC'}
      />
    );
  } catch (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
          <h1 className="text-base font-bold">Knowledge Index Belum Tersedia</h1>
          <p className="mt-1">
            {error instanceof Error
              ? error.message
              : 'Jalankan npm run kb:build untuk menghasilkan src/generated/kb-index.json.'}
          </p>
        </div>
      </div>
    );
  }
}
