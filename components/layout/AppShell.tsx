'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BookOpen,
  Building2,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Shield,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth, type ClientUser } from '@/components/auth/AuthContext';
import { LoginModal } from '@/components/auth/LoginModal';

const NAV_ITEMS = [
  { href: '/', label: 'Smart Assistant', icon: MessageSquareText },
  { href: '/knowledge-base', label: 'Knowledge Base', icon: BookOpen },
  { href: '/knowledge-base/status', label: 'Status Pemrosesan', icon: Activity },
];

function HeaderBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, openLoginModal } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-red-900/15 bg-white/95 backdrop-blur-md">
      <div className="h-1 w-full bg-gradient-to-r from-red-800 via-red-600 to-red-700" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-700 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm sm:text-base font-bold tracking-tight text-slate-900">
                  BAPENDA DELI SERDANG
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-600/20">
                  Smart Assistant
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                Badan Pendapatan Daerah Kabupaten Deli Serdang
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : item.href === '/knowledge-base'
                    ? pathname === '/knowledge-base' ||
                      (pathname.startsWith('/knowledge-base/') && !pathname.startsWith('/knowledge-base/status'))
                    : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Auth Controls */}
          <div className="hidden md:flex items-center gap-2.5">
            {user ? (
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <Shield className="h-4 w-4 text-red-700" />
                  <div className="text-left leading-tight">
                    <div className="text-xs font-semibold text-slate-900">{user.username}</div>
                    <div className="text-[10px] font-medium text-red-700">Role: {user.role}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openLoginModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 transition shadow-xs"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login ASN / Admin
              </button>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Toggle menu navigasi"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 py-3 space-y-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium ${
                    isActive ? 'bg-red-50 text-red-700' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div className="pt-2 border-t border-slate-200">
              {user ? (
                <div className="flex items-center justify-between px-3 py-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{user.displayName}</div>
                    <div className="text-[11px] text-red-700 font-medium">Role: {user.role}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Keluar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openLoginModal();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <LogIn className="h-4 w-4" />
                  Login ASN / Admin
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  return (
    <div className="min-h-screen flex flex-col">
      <HeaderBar />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            © {new Date().getFullYear()} Badan Pendapatan Daerah Kabupaten Deli Serdang — Smart Assistant (RAG File-Based)
          </span>
          <span className="text-slate-400">
            Powered by Next.js + Google Gemini • Zero External Database
          </span>
        </div>
      </footer>
      <LoginModal
        onLoginSuccess={() => {
          router.refresh();
        }}
      />
    </div>
  );
}

export function AppShell({
  initialUser,
  children,
}: {
  initialUser: ClientUser | null;
  children: React.ReactNode;
}) {
  return (
    <AuthProvider initialUser={initialUser}>
      <ShellInner>{children}</ShellInner>
    </AuthProvider>
  );
}
