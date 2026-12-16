export type AccessMode = 'INTERNAL' | 'PUBLIC';

export type DocumentStatus = 'Published' | 'Draft' | 'Archived';

export type DocumentFormat = 'markdown' | 'txt' | 'pdf' | 'docx' | 'xlsx';

export interface KnowledgeManifestEntry {
  documentId: string;
  title: string;
  category: string;
  accessMode: AccessMode;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  status: DocumentStatus;
  workUnit: string;
  format: DocumentFormat;
  sourcePath: string;
  tags?: string[];
  requiresOcr?: boolean;
  summary?: string;
}

export interface KnowledgeManifest {
  schemaVersion: string;
  institution: string;
  updatedAt: string;
  documents: KnowledgeManifestEntry[];
}

export interface ExtractedSection {
  pageNumber?: number;
  section?: string;
  text: string;
}

export interface ExtractedDocument {
  documentId: string;
  sourcePath: string;
  format: DocumentFormat;
  ocrApplied: boolean;
  rawCharacterCount: number;
  sections: ExtractedSection[];
  warnings: string[];
}

export interface KnowledgeChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  status: DocumentStatus;
  category: string;
  accessMode: AccessMode;
  workUnit: string;
  pageNumber?: number;
  section?: string;
  chunkIndex: number;
  tokenEstimate: number;
  content: string;
  embedding: number[];
}

export interface DocumentProcessingRecord {
  documentId: string;
  title: string;
  category: string;
  accessMode: AccessMode;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  status: DocumentStatus;
  workUnit: string;
  format: DocumentFormat;
  sourcePath: string;
  processingStatus: 'indexed' | 'skipped-unpublished' | 'failed';
  reason?: string;
  chunkCount: number;
  ocrApplied: boolean;
  extractedCharacters: number;
  updatedAt: string;
  checksum?: string;
  warnings?: string[];
}

export interface KnowledgeIndex {
  schemaVersion: string;
  generatedAt: string;
  embeddingModel: string;
  embeddingProvider: 'gemini' | 'local-hash-dev-fallback';
  dimensions: number;
  chunkConfig: {
    targetTokens: number;
    overlapTokens: number;
  };
  documents: DocumentProcessingRecord[];
  chunks: KnowledgeChunk[];
}

export interface KnowledgeBuildReport {
  generatedAt: string;
  embeddingModel: string;
  embeddingProvider: 'gemini' | 'local-hash-dev-fallback';
  dimensions: number;
  totalManifestDocuments: number;
  indexedDocuments: number;
  skippedUnpublished: number;
  failedDocuments: number;
  totalChunks: number;
  failures: Array<{
    documentId: string;
    sourcePath: string;
    error: string;
  }>;
  documents: DocumentProcessingRecord[];
}
