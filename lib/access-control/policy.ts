import type { AuthSession } from '@/types/auth';
import type { AccessMode, DocumentProcessingRecord, KnowledgeChunk } from '@/types/kb';

export function isInternalAuthorized(session: AuthSession | null): boolean {
  return Boolean(session && (session.role === 'ASN' || session.role === 'ADMIN'));
}

export function isAdminAuthorized(session: AuthSession | null): boolean {
  return Boolean(session && session.role === 'ADMIN');
}

/**
 * Memastikan mode chatbot sesuai dengan hak akses sesi saat ini di sisi server.
 */
export function canUseChatMode(mode: AccessMode, session: AuthSession | null): {
  allowed: boolean;
  reason?: string;
} {
  if (mode === 'PUBLIC') {
    return { allowed: true };
  }

  if (process.env.DEPLOY_PUBLIC_ONLY === 'true') {
    return {
      allowed: false,
      reason: 'Instance ini dikonfigurasi hanya untuk layanan PUBLIC (DEPLOY_PUBLIC_ONLY=true).',
    };
  }

  if (!isInternalAuthorized(session)) {
    return {
      allowed: false,
      reason: 'Mode INTERNAL hanya dapat diakses oleh ASN/Admin Bapenda yang telah terautentikasi.',
    };
  }

  return { allowed: true };
}

/**
 * Filter akses server-side untuk chunk pengetahuan pada RAG Engine.
 * - Hanya dokumen berstatus Published yang boleh digunakan.
 * - Mode PUBLIC tidak pernah menerima chunk INTERNAL.
 */
export function filterChunksByAccessPolicy(
  chunks: KnowledgeChunk[],
  mode: AccessMode,
  session: AuthSession | null
): KnowledgeChunk[] {
  const modeCheck = canUseChatMode(mode, session);
  if (!modeCheck.allowed) {
    return [];
  }

  return chunks.filter((chunk) => {
    if (chunk.status !== 'Published') {
      return false;
    }
    if (mode === 'PUBLIC') {
      return chunk.accessMode === 'PUBLIC';
    }
    // Mode INTERNAL untuk ASN/Admin terautentikasi dapat mengakses dokumen INTERNAL dan PUBLIC yang Published
    return chunk.accessMode === 'INTERNAL' || chunk.accessMode === 'PUBLIC';
  });
}

/**
 * Filter daftar dokumen untuk endpoint/halaman Knowledge Management sesuai peran pengguna.
 */
export function filterDocumentsForViewer(
  documents: DocumentProcessingRecord[],
  session: AuthSession | null
): DocumentProcessingRecord[] {
  if (isAdminAuthorized(session)) {
    return documents;
  }
  if (isInternalAuthorized(session)) {
    return documents.filter((d) => d.status === 'Published');
  }
  return documents.filter((d) => d.accessMode === 'PUBLIC' && d.status === 'Published');
}

export function canInspectDocument(doc: DocumentProcessingRecord, session: AuthSession | null): boolean {
  if (isAdminAuthorized(session)) {
    return true;
  }
  if (isInternalAuthorized(session)) {
    return doc.status === 'Published';
  }
  return doc.accessMode === 'PUBLIC' && doc.status === 'Published';
}
