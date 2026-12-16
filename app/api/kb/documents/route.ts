import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/access-control/auth';
import { filterDocumentsForViewer } from '@/lib/access-control/policy';
import { loadKnowledgeIndex } from '@/lib/kb/loader';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    const index = loadKnowledgeIndex();
    const visibleDocs = filterDocumentsForViewer(index.documents, session);

    return NextResponse.json({
      generatedAt: index.generatedAt,
      embeddingModel: index.embeddingModel,
      embeddingProvider: index.embeddingProvider,
      dimensions: index.dimensions,
      viewerRole: session?.role ?? 'PUBLIC',
      totalVisible: visibleDocs.length,
      documents: visibleDocs,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: {
          code: 'KB_INDEX_UNAVAILABLE',
          message: error instanceof Error ? error.message : 'Knowledge index tidak tersedia.',
        },
      },
      { status: 500 }
    );
  }
}
