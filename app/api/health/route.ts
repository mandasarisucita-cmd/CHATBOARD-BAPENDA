import { NextResponse } from 'next/server';
import { getGeminiConfig } from '@/lib/gemini/client';
import { loadKnowledgeIndex } from '@/lib/kb/loader';

export const runtime = 'nodejs';

export async function GET() {
  const gemini = getGeminiConfig();
  let kbStatus: { ready: boolean; publicDocuments: number; embeddingProvider?: string } = {
    ready: false,
    publicDocuments: 0,
  };

  try {
    const index = loadKnowledgeIndex();
    const publicDocs = index.documents.filter(
      (d) => d.accessMode === 'PUBLIC' && d.status === 'Published'
    );
    kbStatus = {
      ready: true,
      publicDocuments: publicDocs.length,
      embeddingProvider: index.embeddingProvider,
    };
  } catch {
    kbStatus.ready = false;
  }

  return NextResponse.json({
    status: 'ok',
    service: 'Bapenda Deli Serdang Smart Assistant',
    geminiConfigured: gemini.hasApiKey,
    knowledgeBase: kbStatus,
    timestamp: new Date().toISOString(),
  });
}
