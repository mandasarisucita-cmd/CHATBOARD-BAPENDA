import React from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  FileWarning,
  Layers,
  SkipForward,
  Terminal,
} from 'lucide-react';
import { getServerSession } from '@/lib/access-control/auth';
import { filterDocumentsForViewer, isInternalAuthorized } from '@/lib/access-control/policy';
import { loadKnowledgeBuildReport, loadKnowledgeIndex } from '@/lib/kb/loader';
import { AuthGateCard } from '@/components/kb/AuthGateCard';

export const dynamic = 'force-dynamic';

export default async function ProcessingStatusPage() {
  const session = await getServerSession();

  if (!isInternalAuthorized(session)) {
    return (
      <AuthGateCard
        title="Halaman Status Pemrosesan Terlindungi"
        description="Informasi detail pipeline ekstraksi, chunking, embedding, dan log dokumen gagal/draf hanya dapat diakses oleh ASN atau Admin Bapenda yang terautentikasi."
        showLogin={true}
      />
    );
  }

  let index;
  let report;
  try {
    index = loadKnowledgeIndex();
    report = loadKnowledgeBuildReport();
  } catch (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
          {error instanceof Error ? error.message : 'Knowledge index belum tersedia.'}
        </div>
      </div>
    );
  }

  const visibleDocs = filterDocumentsForViewer(report?.documents ?? index.documents, session);
  const indexedCount = visibleDocs.filter((d) => d.processingStatus === 'indexed').length;
  const skippedCount =
    session?.role === 'ADMIN'
      ? visibleDocs.filter((d) => d.processingStatus === 'skipped-unpublished').length
      : 0;
  const failedCount =
    session?.role === 'ADMIN'
      ? visibleDocs.filter((d) => d.processingStatus === 'failed').length
      : 0;
  const totalChunks = visibleDocs.reduce((sum, d) => sum + d.chunkCount, 0);
  const failures = session?.role === 'ADMIN' ? report?.failures ?? [] : [];

  const formattedBuildTime = new Date(report?.generatedAt ?? index.generatedAt).toLocaleString(
    'id-ID',
    {
      dateStyle: 'full',
      timeStyle: 'medium',
    }
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/knowledge-base"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Dashboard Knowledge Base
          </Link>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-red-700" />
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Status Pemrosesan Pipeline Knowledge Base
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Terakhir dibangun pada: <strong className="text-slate-800">{formattedBuildTime}</strong> • Role:{' '}
            <span className="font-semibold text-red-700">{session?.role}</span>
          </p>
        </div>
      </div>

      {/* Warning if local fallback */}
      {index.embeddingProvider === 'local-hash-dev-fallback' && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900">
          <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>Mode Pengembangan Offline Aktif:</strong> Index saat ini dibangun menggunakan{' '}
            <code className="font-mono">local-hash-dev-fallback</code> karena{' '}
            <code className="font-mono">GEMINI_API_KEY</code> belum digunakan saat build. Sebelum deployment produksi ke Vercel, jalankan{' '}
            <code className="font-mono font-semibold">npm run kb:build</code> dengan{' '}
            <code className="font-mono">GEMINI_API_KEY</code> aktif untuk menggunakan model{' '}
            <code className="font-mono">gemini-embedding-001</code>.
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Dokumen Terlihat</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">{visibleDocs.length}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
            <span>Berhasil Diindeks</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-900">{indexedCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
            <span>Dilewati (Draft/Arsip)</span>
            <SkipForward className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-800">{skippedCount}</div>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4">
          <div className="flex items-center justify-between text-xs text-red-700 font-medium">
            <span>Gagal Diproses</span>
            <FileWarning className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-red-800">{failedCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
            <span>Total Chunks</span>
            <Layers className="h-4 w-4 text-red-700" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">{totalChunks}</div>
        </div>
      </div>

      {/* Pipeline Technical Config */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="flex items-start gap-3">
          <Cpu className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-slate-900 text-sm">Konfigurasi Embedding & Chunking</div>
            <p className="text-slate-600">
              Model Embedding: <code className="font-mono text-slate-900">{index.embeddingModel}</code> ({index.embeddingProvider})
            </p>
            <p className="text-slate-600">
              Output Dimensionality: <strong className="text-slate-900">{index.dimensions}</strong>
            </p>
            <p className="text-slate-600">
              Ukuran Chunk: <strong className="text-slate-900">~{index.chunkConfig.targetTokens} token</strong> • Overlap:{' '}
              <strong className="text-slate-900">~{index.chunkConfig.overlapTokens} token</strong>
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Terminal className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-slate-900 text-sm">Perintah CLI Pemrosesan Lokal</div>
            <p className="text-slate-600">
              Validasi Manifest & Index: <code className="font-mono text-red-800">npm run kb:validate</code>
            </p>
            <p className="text-slate-600">
              Ekstraksi (+OCR PDF Scan): <code className="font-mono text-red-800">npm run kb:extract -- --ocr</code>
            </p>
            <p className="text-slate-600">
              Bangun Index Gemini: <code className="font-mono text-red-800">npm run kb:build</code>
            </p>
          </div>
        </div>
      </div>

      {/* Failures list if any */}
      {failures.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 space-y-2">
          <h2 className="text-sm font-bold text-red-900">Daftar Dokumen Gagal Diproses</h2>
          <ul className="space-y-1 text-xs text-red-800 list-disc pl-5">
            {failures.map((f) => (
              <li key={f.documentId}>
                <strong>{f.documentId}</strong> ({f.sourcePath}): {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Detailed Processing Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3 font-semibold">Document ID & Judul</th>
                <th className="px-4 py-3 font-semibold">Mode & Status</th>
                <th className="px-4 py-3 font-semibold">Hasil Pipeline</th>
                <th className="px-4 py-3 font-semibold">Chunks / Karakter</th>
                <th className="px-4 py-3 font-semibold">Checksum & Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {visibleDocs.map((doc) => (
                <tr key={doc.documentId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 max-w-sm">
                    <Link
                      href={`/knowledge-base/${encodeURIComponent(doc.documentId)}`}
                      className="font-mono font-semibold text-red-700 hover:underline"
                    >
                      {doc.documentId}
                    </Link>
                    <div className="font-medium text-slate-900 mt-0.5">{doc.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">{doc.sourcePath}</div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="font-semibold text-slate-800">{doc.accessMode}</span>
                    <div className="text-[11px] text-slate-500">
                      {doc.status} • v{doc.version}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        doc.processingStatus === 'indexed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : doc.processingStatus === 'skipped-unpublished'
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {doc.processingStatus}
                    </span>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Format: {doc.format.toUpperCase()} {doc.ocrApplied ? '• OCR' : ''}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{doc.chunkCount} chunks</div>
                    <div className="text-[11px] text-slate-500">
                      {doc.extractedCharacters.toLocaleString('id-ID')} karakter
                    </div>
                  </td>

                  <td className="px-4 py-3.5 max-w-xs text-[11px] text-slate-600">
                    {doc.checksum && <div className="font-mono text-slate-500">sha256:{doc.checksum}</div>}
                    {doc.reason && <div className="text-amber-800 mt-0.5">{doc.reason}</div>}
                    {doc.warnings && doc.warnings.length > 0 && (
                      <div className="text-amber-700 mt-0.5">{doc.warnings.join('; ')}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
