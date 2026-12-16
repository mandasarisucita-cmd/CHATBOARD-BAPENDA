import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/access-control/auth';
import { filterDocumentsForViewer, isInternalAuthorized } from '@/lib/access-control/policy';
import { loadKnowledgeBuildReport, loadKnowledgeIndex } from '@/lib/kb/loader';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!isInternalAuthorized(session)) {
    return NextResponse.json(
      {
        error: {
          code: 'UNAUTHORIZED',
          message: 'Status pemrosesan Knowledge Base hanya dapat diakses oleh ASN atau Admin terautentikasi.',
        },
      },
      { status: 401 }
    );
  }

  try {
    const index = loadKnowledgeIndex();
    const report = loadKnowledgeBuildReport();
    const visibleDocs = filterDocumentsForViewer(report?.documents ?? index.documents, session);

    return NextResponse.json({
      generatedAt: report?.generatedAt ?? index.generatedAt,
      embeddingModel: index.embeddingModel,
      embeddingProvider: index.embeddingProvider,
      dimensions: index.dimensions,
      chunkConfig: index.chunkConfig,
      totalManifestDocuments: visibleDocs.length,
      indexedDocuments: visibleDocs.filter((d) => d.processingStatus === 'indexed').length,
      skippedUnpublished:
        session?.role === 'ADMIN'
          ? visibleDocs.filter((d) => d.processingStatus === 'skipped-unpublished').length
          : 0,
      failedDocuments:
        session?.role === 'ADMIN'
          ? visibleDocs.filter((d) => d.processingStatus === 'failed').length
          : 0,
      totalChunks: visibleDocs.reduce((sum, d) => sum + d.chunkCount, 0),
      failures: session?.role === 'ADMIN' ? report?.failures ?? [] : [],
      documents: visibleDocs,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: {
          code: 'KB_STATUS_ERROR',
          message: error instanceof Error ? error.message : 'Gagal memuat status pemrosesan.',
        },
      },
      { status: 500 }
    );
  }
}
