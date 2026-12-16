'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Loader2,
  Lock,
  PlusCircle,
  Send,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import type { AccessMode } from '@/types/kb';
import type { ChatCitation, ChatHistoryTurn, ChatResponseBody } from '@/types/chat';
import { useAuth } from '@/components/auth/AuthContext';
import { MarkdownText } from './MarkdownText';

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AccessMode;
  citations?: ChatCitation[];
  meta?: ChatResponseBody['meta'];
  timestamp: string;
}

const PUBLIC_PROMPTS = [
  'Apa saja persyaratan dan jangka waktu balik nama / mutasi PBB-P2?',
  'Berapa tarif BPHTB dan nilai NPOPTKP berdasarkan Perda 1 Tahun 2024?',
  'Di mana lokasi kantor Bapenda Deli Serdang, jam operasional, dan kanal pembayaran pajak?',
  'Bagaimana cara mendaftar NPWPD dan batas waktu pelaporan SPTPD PBJT?',
];

const INTERNAL_PROMPTS = [
  'Bagaimana sistematika 6 bagian Nota Dinas permohonan eksaminasi PKS/SK Tim Percepatan PAD?',
  'Apa batas waktu pertanggungjawaban SPPD dan dokumen pendukung yang wajib dilampirkan?',
  'Bagaimana tahapan penagihan aktif piutang pajak daerah dan pendampingan hukum DATUN?',
  'Apa standar tipografi dan kop naskah dinas menurut Perbup Nomor 38 Tahun 2023?',
];

function CitationCard({ citation, index }: { citation: ChatCitation; index: number }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs transition hover:border-red-300">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-red-700 text-[10px] font-bold text-white">
              {index + 1}
            </span>
            <span className="font-semibold text-slate-900 truncate">{citation.documentTitle}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
            <span className="font-mono font-medium text-red-800">{citation.documentNumber}</span>
            <span>Versi {citation.version}</span>
            {citation.section && <span>Bagian: {citation.section}</span>}
            {citation.pageNumber && <span>Hal. {citation.pageNumber}</span>}
            <span className="text-slate-500">
              Skor kemiripan: {(citation.similarity * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Link
            href={`/knowledge-base/${encodeURIComponent(citation.documentId)}`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-red-300 hover:text-red-700 transition"
            title="Lihat detail dokumen"
          >
            Detail
            <ExternalLink className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
            aria-label="Tampilkan kutipan teks"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
          {citation.excerpt}
        </div>
      )}
    </div>
  );
}

export function ChatInterface({ deployPublicOnly }: { deployPublicOnly: boolean }) {
  const { user, openLoginModal } = useAuth();
  const isInternalUser = Boolean(user && (user.role === 'ASN' || user.role === 'ADMIN'));

  const [mode, setMode] = useState<AccessMode>('PUBLIC');
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Jika user logout saat berada di mode INTERNAL, otomatis kembalikan ke PUBLIC
  useEffect(() => {
    if (mode === 'INTERNAL' && !isInternalUser) {
      setMode('PUBLIC');
    }
  }, [mode, isInternalUser]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  function handleSelectMode(target: AccessMode) {
    setErrorMsg(null);
    if (target === 'INTERNAL') {
      if (deployPublicOnly) {
        setErrorMsg('Instance ini berjalan dalam mode publik murni (DEPLOY_PUBLIC_ONLY=true).');
        return;
      }
      if (!isInternalUser) {
        openLoginModal();
        return;
      }
    }
    if (target !== mode) {
      setMode(target);
      setMessages([]);
    }
  }

  function handleNewConversation() {
    setMessages([]);
    setErrorMsg(null);
    setQuestion('');
  }

  async function submitQuestion(textToSend?: string) {
    const trimmed = (textToSend ?? question).trim();
    if (!trimmed || loading) return;

    if (trimmed.length < 3) {
      setErrorMsg('Pertanyaan minimal 3 karakter.');
      return;
    }

    setErrorMsg(null);
    const userMsg: UiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      mode,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    const historyPayload: ChatHistoryTurn[] = messages
      .filter((m) => m.mode === mode)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, 1200),
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setQuestion('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          mode,
          history: historyPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message || 'Gagal memproses pertanyaan.');
        return;
      }

      const payload = data as ChatResponseBody;
      const assistantMsg: UiMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: payload.answer,
        mode: payload.mode,
        citations: payload.citations,
        meta: payload.meta,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setErrorMsg('Tidak dapat terhubung ke server Chat Engine. Periksa koneksi jaringan Anda.');
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitQuestion();
    }
  }

  const starterPrompts = mode === 'INTERNAL' ? INTERNAL_PROMPTS : PUBLIC_PROMPTS;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Hero / Mode Switcher Card */}
      <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-red-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <Sparkles className="h-3 w-3" />
                RAG + Gemini AI
              </span>
              <span className="text-xs font-medium text-slate-500">
                File-Based Knowledge Base
              </span>
            </div>
            <h1 className="mt-1.5 text-lg sm:text-xl font-bold text-slate-900">
              Asisten Cerdas Bapenda Kabupaten Deli Serdang
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Jawaban berbasis dokumen resmi terindeks dengan sitasi pasal, bagian, dan nomor dokumen.
            </p>
          </div>

          {/* Mode Toggle + New Chat */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => handleSelectMode('PUBLIC')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  mode === 'PUBLIC'
                    ? 'bg-red-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                Mode PUBLIC
              </button>

              {!deployPublicOnly && (
                <button
                  type="button"
                  onClick={() => handleSelectMode('INTERNAL')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    mode === 'INTERNAL'
                      ? 'bg-red-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isInternalUser ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  Mode INTERNAL (ASN)
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleNewConversation}
              disabled={messages.length === 0 && !question}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
            >
              <PlusCircle className="h-3.5 w-3.5 text-red-700" />
              Percakapan Baru
            </button>
          </div>
        </div>

        {/* Active Mode Description Bar */}
        <div
          className={`mt-3.5 flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs ${
            mode === 'INTERNAL'
              ? 'bg-red-50 text-red-900 border border-red-200'
              : 'bg-slate-50 text-slate-700 border border-slate-200'
          }`}
        >
          <Info className="h-4 w-4 shrink-0 text-red-700" />
          {mode === 'INTERNAL' ? (
            <span>
              <strong>Mode INTERNAL Aktif ({user?.role}):</strong> Mengakses dokumen SOP internal, tata naskah dinas Perbup 38/2023, pedoman SPPD/SPT, template nota dinas, serta dokumen publik Published.
            </span>
          ) : (
            <span>
              <strong>Mode PUBLIC Aktif:</strong> Menyediakan informasi pelayanan pajak daerah (PBB-P2, BPHTB, PBJT, Reklame), persyaratan, alur, biaya, jam layanan, dan FAQ resmi. Dokumen internal diblokir di server.
            </span>
          )}
        </div>
      </div>

      {/* Chat Conversation Window */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col">
        <div className="min-h-[380px] max-h-[58vh] overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/40">
          {messages.length === 0 ? (
            <div className="py-6 text-center max-w-2xl mx-auto">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700 ring-1 ring-red-200">
                <Bot className="h-6 w-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {mode === 'INTERNAL'
                  ? 'Siap Membantu Administrasi & SOP ASN Bapenda'
                  : 'Selamat Datang di Layanan Informasi Publik Bapenda'}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Ajukan pertanyaan Anda atau pilih salah satu contoh topik resmi di bawah ini:
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {starterPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void submitQuestion(prompt)}
                    className="group rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 hover:border-red-400 hover:bg-red-50/40 transition shadow-2xs"
                  >
                    <span className="font-medium text-slate-800 group-hover:text-red-800">
                      {prompt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-700 text-white mt-0.5">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-red-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-2xs'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <div>
                      <div className="mb-2 flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2">
                        {msg.meta?.grounded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                            <CheckCircle2 className="h-3 w-3" />
                            Berdasarkan Dokumen Resmi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                            <ShieldAlert className="h-3 w-3" />
                            Sumber Tidak Ditemukan
                          </span>
                        )}
                        {msg.meta && (
                          <span className="text-[11px] text-slate-400">
                            {msg.meta.model} • {msg.meta.retrievedChunks} chunk • {msg.meta.latencyMs} ms
                          </span>
                        )}
                      </div>

                      <MarkdownText content={msg.content} />

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                            <FileText className="h-3.5 w-3.5 text-red-700" />
                            Referensi Sumber Resmi ({msg.citations.length})
                          </div>
                          <div className="space-y-2">
                            {msg.citations.map((cit, idx) => (
                              <CitationCard key={cit.chunkId} citation={cit} index={idx} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className={`mt-1.5 text-[10px] ${
                      msg.role === 'user' ? 'text-red-100 text-right' : 'text-slate-400'
                    }`}
                  >
                    {msg.timestamp} • Mode {msg.mode}
                  </div>
                </div>

                {msg.role === 'user' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 mt-0.5">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-700 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 flex items-center gap-2.5 shadow-2xs">
                <Loader2 className="h-4 w-4 animate-spin text-red-700" />
                <span>Mencari dokumen relevan dan menyusun jawaban berbasis referensi resmi...</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="border-t border-red-200 bg-red-50 px-4 py-3 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 text-xs sm:text-sm text-red-800">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-semibold text-red-700 hover:underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Question Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion();
          }}
          className="border-t border-slate-200 bg-white p-3 sm:p-4"
        >
          <div className="flex items-end gap-2.5">
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={1500}
              disabled={loading}
              placeholder={
                mode === 'INTERNAL'
                  ? 'Tanyakan SOP internal, tata naskah dinas, SPPD, atau template nota dinas...'
                  : 'Tanyakan informasi pelayanan PBB-P2, BPHTB, pajak daerah, biaya, atau jam layanan...'
              }
              className="flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 3}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-700 px-4 sm:px-5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-xs"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Tekan Enter untuk kirim, Shift+Enter untuk baris baru. Riwayat percakapan bersifat sementara.</span>
            <span>{question.length}/1500</span>
          </div>
        </form>
      </div>
    </div>
  );
}
