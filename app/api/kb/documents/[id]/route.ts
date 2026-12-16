import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/access-control/auth';
import { canInspectDocument } from '@/lib/access-control/policy';
import { loadKnowledgeIndex } from '@/lib/kb/loader';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = getSessionFromRequest(req);
    const index = loadKnowledgeIndex();

    const doc = index.documents.find((d) => d.documentId === id);
    if (!doc || !canInspectDocument(doc, session)) {
      const status = doc && session ? 403 : 404;
      return NextResponse.json(
        {
          error: {
            code: 'DOCUMENT_NOT_FOUND_OR_FORBIDDEN',
            message: 'Dokumen tidak ditemukan atau Anda tidak memiliki hak akses.',
          },
        },
        { status }
      );
    }

    const chunks = index.chunks
      .filter((c) => c.documentId === doc.documentId)
      .map((c) => ({
        chunkId: c.chunkId,
        documentId: c.documentId,
        documentTitle: c.documentTitle,
        documentNumber: c.documentNumber,
        version: c.version,
        effectiveDate: c.effectiveDate,
        status: c.status,
        category: c.category,
        accessMode: c.accessMode,
        workUnit: c.workUnit,
        pageNumber: c.pageNumber,
        section: c.section,
        chunkIndex: c.chunkIndex,
        tokenEstimate: c.tokenEstimate,
        content: c.content,
      }));

    return NextResponse.json({
      document: doc,
      chunks,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: {
          code: 'KB_INDEX_UNAVAILABLE',
          message: error instanceof Error ? error.message : 'Gagal memuat detail dokumen.',
        },
      },
      { status: 500 }
    );
  }
}
