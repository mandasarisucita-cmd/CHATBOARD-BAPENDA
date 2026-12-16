import type { AccessMode } from './kb';

export type ChatRole = 'user' | 'assistant';

export interface ChatHistoryTurn {
  role: ChatRole;
  content: string;
}

export interface ChatCitation {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  category: string;
  workUnit: string;
  pageNumber?: number;
  section?: string;
  similarity: number;
  excerpt: string;
}

export interface ChatRequestBody {
  question: string;
  mode: AccessMode;
  history?: ChatHistoryTurn[];
}

export interface ChatResponseBody {
  answer: string;
  mode: AccessMode;
  citations: ChatCitation[];
  meta: {
    model: string;
    embeddingProvider: string;
    retrievedChunks: number;
    latencyMs: number;
    grounded: boolean;
  };
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: string;
  };
}
