'use client';

import React, { useState } from 'react';
import { Lock, LogIn, ShieldCheck, X, AlertCircle } from 'lucide-react';
import { useAuth, type ClientUser } from './AuthContext';

export function LoginModal({ onLoginSuccess }: { onLoginSuccess?: (user: ClientUser) => void }) {
  const { isLoginModalOpen, closeLoginModal, setUser } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isLoginModalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || 'Login gagal. Periksa kembali kredensial Anda.');
        return;
      }

      setUser(data.user);
      setUsername('');
      setPassword('');
      closeLoginModal();
      onLoginSuccess?.(data.user);
    } catch {
      setError('Gagal terhubung ke server autentikasi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-red-700 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5" />
            <div>
              <h2 id="login-modal-title" className="font-semibold text-base leading-tight">
                Autentikasi ASN / Admin Bapenda
              </h2>
              <p className="text-xs text-red-100">Akses Mode INTERNAL & Manajemen Knowledge Base</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeLoginModal}
            className="rounded-lg p-1.5 text-red-100 hover:bg-red-800 hover:text-white transition"
            aria-label="Tutup dialog login"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="auth-username" className="block text-sm font-medium text-slate-700 mb-1.5">
              Username Kedinasan
            </label>
            <input
              id="auth-username"
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: asn.bapenda atau admin.bapenda"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1.5">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 leading-relaxed">
            Kredensial ASN dan Admin diverifikasi sepenuhnya di server melalui environment variables (
            <code className="font-mono text-slate-800">ASN_USERNAME</code> /{' '}
            <code className="font-mono text-slate-800">ADMIN_USERNAME</code>) dengan sesi cookie HttpOnly terenkripsi HMAC.
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeLoginModal}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60 transition shadow-xs"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
