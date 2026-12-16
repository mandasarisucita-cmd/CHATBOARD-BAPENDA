import type { Metadata } from 'next';
import './globals.css';
import { getServerSession } from '@/lib/access-control/auth';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'BAPENDA DELI SERDANG — Smart Assistant & Knowledge Base',
  description:
    'Asisten Cerdas Berbasis Dokumen Resmi Badan Pendapatan Daerah Kabupaten Deli Serdang untuk ASN dan Pelayanan Publik.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession();
  const initialUser = session
    ? {
        userId: session.userId,
        username: session.username,
        displayName: session.displayName,
        role: session.role,
        unitKerja: session.unitKerja,
      }
    : null;

  return (
    <html lang="id">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900">
        <AppShell initialUser={initialUser}>{children}</AppShell>
      </body>
    </html>
  );
}
