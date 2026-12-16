'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock, LogIn } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';

export function AuthGateCard({
  title,
  description,
  showLogin = true,
}: {
  title: string;
  description: string;
  showLogin?: boolean;
}) {
  const { openLoginModal } = useAuth();

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-xs">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700 ring-1 ring-red-200">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {showLogin && (
            <button
              type="button"
              onClick={openLoginModal}
              className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 transition"
            >
              <LogIn className="h-4 w-4" />
              Login ASN / Admin
            </button>
          )}
          <Link
            href="/knowledge-base"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Knowledge Base
          </Link>
        </div>
      </div>
    </div>
  );
}
