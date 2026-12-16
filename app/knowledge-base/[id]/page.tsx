import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileCode2,
  FileText,
  Globe,
  Hash,
  Layers,
  Lock,
  ScanText,
  Tag,
} from 'lucide-react';
import { getServerSession } from '@/lib/access-control/auth';
import { canInspectDocument } from '@/lib/access-control/policy';
import { loadKnowledgeIndex } from '@/lib/kb/loader';
import { AuthGateCard } from '@/components/kb/AuthGateCard';

export const dynamic = 'force-dynamic';

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const session = await getServerSession();

  let index;
  try {
    index = loadKnowledgeIndex();
  } catch (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
          {error instanceof Error ? error.message : 'Knowledge index tidak tersedia.'}
        </div>
      </div>
    );
  }

  const doc = index.documents.find((d) => d.documentId === decodedId);

  if (!doc || !canInspectDocument(doc, session)) {
    return (
      <AuthGateCard
        title="Dokumen Tidak Ditemukan atau Memerlukan Hak Akses"
        description={
          session
            ? 'Dokumen ini tidak ditemukan atau berstatus non-Published yang hanya dapat diakses oleh Administrator.'
            : 'Dokumen yang Anda minta mungkin termasuk dokumen INTERNAL ASN atau tidak tersedia untuk publik. Silakan login sebagai ASN/Admin jika Anda berwenang.'
        }
        showLogin={!session}
      />
    );
  }

  const chunks = index.chunks.filter((c) => c.documentId === doc.documentId);
  const formattedUpdated = new Date(doc.updatedAt).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div>
        <Link
          href="/knowledge-base"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Inventaris Knowledge Base
        </Link>
      </div>

      {/* Document Metadata Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-red-700 bg-red-50 px-2.5 py-0.5 rounded-md">
                {doc.documentId}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {doc.status}
              </span>
              {doc.accessMode === 'INTERNAL' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                  <Lock className="h-3.5 w-3.5" />
                  INTERNAL
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                  <Globe className="h-3.5 w-3.5" />
                  PUBLIC
                </span>
              )}
            </div>
            <h1 className="mt-2 text-lg sm:text-xl font-bold text-slate-900">{doc.title}</h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">{doc.workUnit}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 text-slate-500">
              <Hash className="h-3.5 w-3.5 text-red-700" />
              Nomor Dokumen
            </div>
            <div className="mt-1 font-mono font-semibold text-slate-900">{doc.documentNumber}</div>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 text-slate-500">
              <Tag className="h-3.5 w-3.5 text-red-700" />
              Versi & Kategori
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              v{doc.version} • {doc.category.toUpperCase()}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-red-700" />
              Tanggal Berlaku
            </div>
            <div className="mt-1 font-semibold text-slate-900">{doc.effectiveDate}</div>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 text-slate-500">
              <Layers className="h-3.5 w-3.5 text-red-700" />
              Hasil Pemrosesan
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              {doc.chunkCount} chunks • {doc.extractedCharacters.toLocaleString('id-ID')} chars
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <FileCode2 className="h-3.5 w-3.5" />
            Format: <strong className="text-slate-700 uppercase">{doc.format}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ScanText className="h-3.5 w-3.5" />
            OCR Offline: <strong className="text-slate-700">{doc.ocrApplied ? 'Ya' : 'Tidak'}</strong>
          </span>
          {doc.checksum && (
            <span>
              Checksum: <code className="font-mono text-slate-700">{doc.checksum}</code>
            </span>
          )}
          <span>Diperbarui: {formattedUpdated}</span>
        </div>

        {doc.reason && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Keterangan Pemrosesan:</strong> {doc.reason}
          </div>
        )}
      </div>

      {/* Chunks Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="h-4 w-4 text-red-700" />
            Potongan Pengetahuan (Chunks) Terindeks ({chunks.length})
          </h2>
        </div>

        {chunks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Dokumen ini tidak memiliki chunk aktif pada index (status: {doc.processingStatus}).
          </div>
        ) : (
          <div className="space-y-3">
            {chunks.map((chunk) => (
              <div
                key={chunk.chunkId}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-red-700">{chunk.chunkId}</span>
                    {chunk.section && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        Bagian: {chunk.section}
                      </span>
                    )}
                    {chunk.pageNumber && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                        Halaman {chunk.pageNumber}
                      </span>
                    )}
                  </div>
                  <span className="text-slate-500">~{chunk.tokenEstimate} token</span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 leading-relaxed">
                  {chunk.content}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
