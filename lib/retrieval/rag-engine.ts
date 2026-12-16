import type { AuthSession } from '@/types/auth';
import type { ChatCitation, ChatHistoryTurn, ChatResponseBody } from '@/types/chat';
import type { AccessMode, KnowledgeChunk } from '@/types/kb';
import { canUseChatMode, filterChunksByAccessPolicy } from '@/lib/access-control/policy';
import { getGeminiConfig } from '@/lib/gemini/client';
import { generateGroundedAnswer } from '@/lib/gemini/chat';
import { embedTextWithGemini, generateLocalHashEmbedding } from '@/lib/gemini/embedding';
import { loadKnowledgeIndex } from '@/lib/kb/loader';
import { cosineSimilarity, lexicalOverlapScore } from './similarity';

export const MAX_RETRIEVED_CHUNKS = 5;
const GEMINI_MIN_SIMILARITY = 0.30;
const LOCAL_HASH_MIN_SIMILARITY = 0.24;

export interface RetrievedChunkResult {
  chunk: KnowledgeChunk;
  similarity: number;
  combinedScore: number;
}

export function searchRelevantChunks(params: {
  queryEmbedding: number[];
  question: string;
  mode: AccessMode;
  session: AuthSession | null;
  topK?: number;
  minScore?: number;
}): RetrievedChunkResult[] {
  const index = loadKnowledgeIndex();
  const eligibleChunks = filterChunksByAccessPolicy(index.chunks, params.mode, params.session);

  if (eligibleChunks.length === 0) {
    return [];
  }

  const scored: RetrievedChunkResult[] = eligibleChunks.map((chunk) => {
    const similarity = cosineSimilarity(params.queryEmbedding, chunk.embedding);
    const lexical = lexicalOverlapScore(
      params.question,
      `${chunk.documentTitle} ${chunk.documentNumber} ${chunk.section ?? ''} ${chunk.content}`
    );

    // Dalam mode INTERNAL, prioritaskan sedikit dokumen INTERNAL jika skor sangat berdekatan
    const modeBias = params.mode === 'INTERNAL' && chunk.accessMode === 'INTERNAL' ? 0.03 : 0;
    const combinedScore = similarity * 0.85 + lexical * 0.15 + modeBias;

    return {
      chunk,
      similarity,
      combinedScore,
    };
  });

  const defaultMinScore =
    index.embeddingProvider === 'gemini' ? GEMINI_MIN_SIMILARITY : LOCAL_HASH_MIN_SIMILARITY;
  const minScore = params.minScore ?? defaultMinScore;
  const minCombined = index.embeddingProvider === 'gemini' ? 0.32 : 0.23;
  const topK = Math.min(MAX_RETRIEVED_CHUNKS, params.topK ?? MAX_RETRIEVED_CHUNKS);

  return scored
    .filter((item) => item.similarity >= minScore || item.combinedScore >= minCombined)
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, topK);
}

function toCitation(item: RetrievedChunkResult): ChatCitation & { content: string } {
  const { chunk, similarity } = item;
  const excerpt =
    chunk.content.length > 260 ? `${chunk.content.slice(0, 257).trim()}...` : chunk.content;

  return {
    chunkId: chunk.chunkId,
    documentId: chunk.documentId,
    documentTitle: chunk.documentTitle,
    documentNumber: chunk.documentNumber,
    version: chunk.version,
    effectiveDate: chunk.effectiveDate,
    category: chunk.category,
    workUnit: chunk.workUnit,
    pageNumber: chunk.pageNumber,
    section: chunk.section,
    similarity: Number(similarity.toFixed(4)),
    excerpt,
    content: chunk.content,
  };
}

/**
 * Menjalankan seluruh alur RAG (Section 5):
 * validasi akses -> embedding pertanyaan -> cosine similarity -> filter akses -> max 5 chunk -> Gemini -> jawaban + referensi.
 */
export async function executeRagChat(params: {
  question: string;
  mode: AccessMode;
  history: ChatHistoryTurn[];
  session: AuthSession | null;
}): Promise<ChatResponseBody> {
  const startTime = Date.now();

  const access = canUseChatMode(params.mode, params.session);
  if (!access.allowed) {
    throw new Error(access.reason || 'Akses ditolak.');
  }

  const index = loadKnowledgeIndex();
  const geminiConfig = getGeminiConfig();

  // Pastikan provider embedding kueri selaras dengan provider index agar ruang vektor cocok
  let queryEmbedding: number[];
  let embeddingProvider: string;

  if (index.embeddingProvider === 'local-hash-dev-fallback') {
    if (geminiConfig.hasApiKey) {
      throw new Error(
        'Knowledge Index saat ini masih menggunakan local-hash-dev-fallback, sedangkan GEMINI_API_KEY aktif. Jalankan "npm run kb:build" untuk membangun ulang index dengan gemini-embedding-001.'
      );
    }
    queryEmbedding = generateLocalHashEmbedding(params.question, index.dimensions);
    embeddingProvider = 'local-hash-dev-fallback';
  } else {
    const embResult = await embedTextWithGemini(params.question, 'RETRIEVAL_QUERY');
    queryEmbedding = embResult.embedding;
    embeddingProvider = embResult.provider;
  }

  const retrieved = searchRelevantChunks({
    queryEmbedding,
    question: params.question,
    mode: params.mode,
    session: params.session,
    topK: MAX_RETRIEVED_CHUNKS,
  });

  if (retrieved.length === 0) {
    return {
      answer:
        'Informasi belum ditemukan pada dokumen resmi Bapenda Kabupaten Deli Serdang yang tersedia untuk mode akses ini. Silakan perjelas kata kunci pertanyaan Anda atau hubungi Loket Pelayanan Bapenda di (061) 7955788.',
      mode: params.mode,
      citations: [],
      meta: {
        model: geminiConfig.chatModel,
        embeddingProvider,
        retrievedChunks: 0,
        latencyMs: Date.now() - startTime,
        grounded: false,
      },
    };
  }

  const contexts = retrieved.map(toCitation);
  const generated = await generateGroundedAnswer({
    question: params.question,
    mode: params.mode,
    history: params.history,
    contexts,
  });

  const citations: ChatCitation[] = contexts.map((ctx) => ({
    chunkId: ctx.chunkId,
    documentId: ctx.documentId,
    documentTitle: ctx.documentTitle,
    documentNumber: ctx.documentNumber,
    version: ctx.version,
    effectiveDate: ctx.effectiveDate,
    category: ctx.category,
    workUnit: ctx.workUnit,
    pageNumber: ctx.pageNumber,
    section: ctx.section,
    similarity: ctx.similarity,
    excerpt: ctx.excerpt,
  }));

  return {
    answer: generated.answer,
    mode: params.mode,
    citations,
    meta: {
      model: generated.model,
      embeddingProvider,
      retrievedChunks: citations.length,
      latencyMs: Date.now() - startTime,
      grounded: true,
    },
  };
}
