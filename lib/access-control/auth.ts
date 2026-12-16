import crypto from 'crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import type { AuthSession, UserRole } from '@/types/auth';

export const SESSION_COOKIE_NAME = 'bapenda_session';
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 jam kerja

let ephemeralDevSecret: string | null = null;

function getAuthSecret(): string {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET wajib dikonfigurasi (minimal 16 karakter) pada environment produksi.');
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isAuthConfigured(): boolean {
  const hasAdmin = Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD?.trim());
  const hasAsn = Boolean(process.env.ASN_USERNAME?.trim() && process.env.ASN_PASSWORD?.trim());
  return hasAdmin || hasAsn;
}

export function authenticateCredentials(username: string, password: string): AuthSession | null {
  const cleanUser = username.trim();
  if (!cleanUser || !password) return null;

  const adminUser = process.env.ADMIN_USERNAME?.trim();
  const adminPass = process.env.ADMIN_PASSWORD?.trim();
  const asnUser = process.env.ASN_USERNAME?.trim();
  const asnPass = process.env.ASN_PASSWORD?.trim();

  const now = Math.floor(Date.now() / 1000);

  if (adminUser && adminPass && safeEqualText(cleanUser, adminUser) && safeEqualText(password, adminPass)) {
    return {
      userId: 'usr-admin-bapenda',
      username: adminUser,
      displayName: 'Administrator Knowledge Base Bapenda',
      role: 'ADMIN',
      unitKerja: 'Bidang Renbang & Sekretariat',
      issuedAt: now,
      expiresAt: now + SESSION_TTL_SECONDS,
    };
  }

  if (asnUser && asnPass && safeEqualText(cleanUser, asnUser) && safeEqualText(password, asnPass)) {
    return {
      userId: 'usr-asn-bapenda',
      username: asnUser,
      displayName: 'Pegawai ASN Bapenda Deli Serdang',
      role: 'ASN',
      unitKerja: 'Badan Pendapatan Daerah Kabupaten Deli Serdang',
      issuedAt: now,
      expiresAt: now + SESSION_TTL_SECONDS,
    };
  }

  return null;
}

export function signSessionToken(session: AuthSession): string {
  const secret = getAuthSecret();
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): AuthSession | null {
  if (!token || !token.includes('.')) return null;

  try {
    const secret = getAuthSecret();
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return null;

    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    if (!safeEqualText(signature, expectedSig)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AuthSession;
    const now = Math.floor(Date.now() / 1000);
    if (!decoded.expiresAt || decoded.expiresAt < now) {
      return null;
    }

    const validRoles: UserRole[] = ['PUBLIC', 'ASN', 'ADMIN'];
    if (!validRoles.includes(decoded.role)) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: NextRequest): AuthSession | null {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getServerSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
