import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import type { KnowledgeManifest } from '@/types/kb';

export const manifestEntrySchema = z
  .object({
    documentId: z.string().min(3, 'Document ID minimal 3 karakter'),
    title: z.string().min(3, 'Nama dokumen wajib diisi'),
    category: z.string().min(2, 'Kategori wajib diisi'),
    accessMode: z.enum(['INTERNAL', 'PUBLIC']),
    documentNumber: z.string().min(2, 'Nomor dokumen wajib diisi'),
    version: z.string().min(1, 'Versi wajib diisi'),
    effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal berlaku harus format YYYY-MM-DD'),
    status: z.enum(['Published', 'Draft', 'Archived']),
    workUnit: z.string().min(2, 'Unit kerja wajib diisi'),
    format: z.enum(['markdown', 'txt', 'pdf', 'docx', 'xlsx']),
    sourcePath: z.string().min(3, 'Path sumber wajib diisi'),
    tags: z.array(z.string()).optional(),
    requiresOcr: z.boolean().optional(),
    summary: z.string().optional(),
  })
  .superRefine((entry, ctx) => {
    const normalizedPath = entry.sourcePath.replace(/\\/g, '/');
    if (entry.accessMode === 'INTERNAL' && !normalizedPath.startsWith('internal/')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourcePath'],
        message: 'Dokumen INTERNAL harus berada di bawah folder knowledge-base/internal/',
      });
    }
    if (entry.accessMode === 'PUBLIC' && !normalizedPath.startsWith('public/')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourcePath'],
        message: 'Dokumen PUBLIC harus berada di bawah folder knowledge-base/public/',
      });
    }
    if (normalizedPath.includes('..')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourcePath'],
        message: 'Path sumber tidak boleh mengandung path traversal (..)',
      });
    }
  });

export const manifestSchema = z.object({
  schemaVersion: z.string().min(1),
  institution: z.string().min(3),
  updatedAt: z.string().min(1),
  documents: z.array(manifestEntrySchema).min(1),
});

export function getKnowledgeBaseRootDir(): string {
  return path.join(process.cwd(), 'knowledge-base');
}

export function loadAndValidateManifest(kbRootDir = getKnowledgeBaseRootDir()): {
  manifest: KnowledgeManifest;
  errors: string[];
} {
  const manifestPath = path.join(kbRootDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest tidak ditemukan di ${manifestPath}`);
  }

  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const parsed = manifestSchema.safeParse(raw);
  const errors: string[] = [];

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join('.')}: ${issue.message}`);
    }
    throw new Error(`Validasi skema manifest gagal:\n- ${errors.join('\n- ')}`);
  }

  const seenIds = new Set<string>();
  const seenPaths = new Set<string>();

  for (const doc of parsed.data.documents) {
    if (seenIds.has(doc.documentId)) {
      errors.push(`Duplikat documentId ditemukan: ${doc.documentId}`);
    }
    seenIds.add(doc.documentId);

    const normalizedPath = doc.sourcePath.replace(/\\/g, '/');
    if (seenPaths.has(normalizedPath)) {
      errors.push(`Duplikat sourcePath ditemukan: ${normalizedPath}`);
    }
    seenPaths.add(normalizedPath);

    const fullPath = path.resolve(kbRootDir, doc.sourcePath);
    if (!fs.existsSync(fullPath)) {
      errors.push(`File dokumen tidak ditemukan (${doc.documentId}): ${doc.sourcePath}`);
    }
  }

  return {
    manifest: parsed.data,
    errors,
  };
}
