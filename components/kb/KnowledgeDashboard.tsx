'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  Filter,
  GitBranch,
  Layers,
  Lock,
  Search,
  Globe,
  ExternalLink,
} from 'lucide-react';
import type { UserRole } from '@/types/auth';
import type { DocumentProcessingRecord } from '@/types/kb';

interface KnowledgeDashboardProps {
  documents: DocumentProcessingRecord[];
  generatedAt: string;
  embeddingModel: string;
  embeddingProvider: string;
  dimensions: number;
  viewerRole: UserRole;
}

function StatusBadge({ status }: { status: DocumentProcessingRecord['status'] }) {
  if (status === 'Published') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <CheckCircle2 className="h-3 w-3" />
        Published
      </span>
    );
  }
  if (status === 'Draft') {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
        Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-500/20">
      Archived
    </span>
  );
}

function ProcessingBadge({ status }: { status: DocumentProcessingRecord['processingStatus'] }) {
  if (status === 'indexed') {
    return (
      <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
        Terindeks
      </span>
    );
  }
  if (status === 'skipped-unpublished') {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
        Dilewati (Non-Published)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
      Gagal
    </span>
  );
}

export function KnowledgeDashboard({
  documents,
  generatedAt,
  embeddingModel,
  embeddingProvider,
  dimensions,
  viewerRole,
}: KnowledgeDashboardProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [modeFilter, setModeFilter] = useState<string>('ALL');

  const categories = useMemo(() => {
    return Array.from(new Set(documents.map((d) => d.category))).sort();
  }, [documents]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (categoryFilter !== 'ALL' && doc.category !== categoryFilter) return false;
      if (modeFilter !== 'ALL' && doc.accessMode !== modeFilter) return false;
      if (!q) return true;
      return (
        doc.documentId.toLowerCase().includes(q) ||
        doc.title.toLowerCase().includes(q) ||
        doc.documentNumber.toLowerCase().includes(q) ||
        doc.workUnit.toLowerCase().includes(q)
      );
    });
  }, [documents, search, categoryFilter, modeFilter]);

  const totalChunks = useMemo(
    () => documents.reduce((acc, doc) => acc + doc.chunkCount, 0),
    [documents]
  );
  const publishedCount = useMemo(
    () => documents.filter((doc) => doc.status === 'Published').length,
    [documents]
  );

  const formattedTime = useMemo(() => {
    try {
      return new Date(generatedAt).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return generatedAt;
    }
  }, [generatedAt]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
              <BookOpen className="h-3.5 w-3.5" />
              Knowledge Management
            </span>
            <span className="text-xs text-slate-500">Hak Akses Aktif: {viewerRole}</span>
          </div>
          <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
            Inventaris Dokumen Knowledge Base
          </h1>
          <p className="text-sm text-slate-600">
            Daftar dokumen resmi terstruktur yang menjadi sumber jawaban Smart Assistant Bapenda Deli Serdang.
          </p>
        </div>

        <Link
          href="/knowledge-base/status"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-red-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-red-800 transition shadow-xs"
        >
          <Activity className="h-4 w-4" />
          Lihat Status Pemrosesan
        </Link>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Dokumen Terlihat</span>
            <FileText className="h-4 w-4 text-red-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{documents.length}</div>
          <div className="mt-1 text-xs text-slate-500">{publishedCount} berstatus Published</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Chunks Terindeks</span>
            <Layers className="h-4 w-4 text-red-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalChunks}</div>
          <div className="mt-1 text-xs text-slate-500">~700 token/chunk, overlap 100</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Model & Dimensi Embedding</span>
            <Cpu className="h-4 w-4 text-red-700" />
          </div>
          <div className="mt-2 text-sm font-bold text-slate-900 truncate">{embeddingModel}</div>
          <div className="mt-1 text-xs text-slate-500">
            {dimensions} dimensi ({embeddingProvider})
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Waktu Pembaruan Index</span>
            <Clock className="h-4 w-4 text-red-700" />
          </div>
          <div className="mt-2 text-sm font-bold text-slate-900">{formattedTime}</div>
          <div className="mt-1 text-xs text-slate-500">Dibundel via Git & Vercel</div>
        </div>
      </div>

      {/* Git-based workflow notice */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex items-start gap-3 text-xs text-slate-600">
        <GitBranch className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-800">Pengelolaan Dokumen Berbasis Git (Tanpa Database Eksternal):</span>{' '}
          Pembaruan dokumen dilakukan secara lokal pada folder <code className="font-mono text-slate-800">knowledge-base/</code> dan{' '}
          <code className="font-mono text-slate-800">manifest.json</code>, lalu memproses ulang index melalui{' '}
          <code className="font-mono text-red-800">npm run kb:build</code> sebelum commit & deploy ulang ke Vercel.
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID dokumen, judul, nomor dokumen, atau unit kerja..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Filter className="h-3.5 w-3.5" />
              <span>Filter:</span>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-red-600 focus:outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.toUpperCase()}
                </option>
              ))}
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              aria-label="Filter mode akses"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-red-600 focus:outline-none"
            >
              <option value="ALL">Semua Mode Akses</option>
              <option value="PUBLIC">PUBLIC</option>
              <option value="INTERNAL">INTERNAL</option>
            </select>
          </div>
        </div>
      </div>

      {/* Documents Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3 font-semibold">Dokumen & Nomor</th>
                <th className="px-4 py-3 font-semibold">Kategori & Akses</th>
                <th className="px-4 py-3 font-semibold">Versi & Berlaku</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Pemrosesan & Chunks</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    Tidak ada dokumen yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.documentId} className="hover:bg-slate-50/70 transition">
                    <td className="px-4 py-3.5 max-w-md">
                      <div className="font-mono text-[11px] font-semibold text-red-700">
                        {doc.documentId}
                      </div>
                      <div className="font-semibold text-slate-900 text-sm leading-snug mt-0.5">
                        {doc.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                        <span className="font-mono">{doc.documentNumber}</span>
                        <span>•</span>
                        <span>{doc.workUnit}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 uppercase">
                        {doc.category}
                      </div>
                      <div className="mt-1.5">
                        {doc.accessMode === 'INTERNAL' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                            <Lock className="h-3 w-3" />
                            INTERNAL
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                            <Globe className="h-3 w-3" />
                            PUBLIC
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">v{doc.version}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{doc.effectiveDate}</div>
                      <div className="text-[10px] text-slate-400 uppercase mt-0.5">{doc.format}</div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={doc.status} />
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <ProcessingBadge status={doc.processingStatus} />
                      <div className="mt-1 text-[11px] text-slate-600">
                        <strong>{doc.chunkCount}</strong> chunks •{' '}
                        {doc.extractedCharacters.toLocaleString('id-ID')} karakter
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <Link
                        href={`/knowledge-base/${encodeURIComponent(doc.documentId)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-400 hover:text-red-700 transition"
                      >
                        Detail
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
