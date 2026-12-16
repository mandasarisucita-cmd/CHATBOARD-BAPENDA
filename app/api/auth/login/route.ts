import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  authenticateCredentials,
  isAuthConfigured,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/access-control/auth';
import { checkRateLimit, extractClientIp } from '@/lib/access-control/rate-limit';

export const runtime = 'nodejs';

const loginSchema = z.object({
  username: z.string().trim().min(2, 'Username wajib diisi').max(64),
  password: z.string().min(4, 'Password wajib diisi').max(128),
});

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req.headers);
  const limit = checkRateLimit(`login:${ip}`, 10, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: `Terlalu banyak percobaan login. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      }
    );
  }

  if (!isAuthConfigured()) {
    return NextResponse.json(
      {
        error: {
          code: 'AUTH_NOT_CONFIGURED',
          message:
            'Kredensial ASN/Admin belum dikonfigurasi pada environment variable server (ADMIN_USERNAME/PASSWORD atau ASN_USERNAME/PASSWORD).',
        },
      },
      { status: 503 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: 'INVALID_JSON', message: 'Body permintaan harus berupa JSON valid.' } },
      { status: 400 }
    );
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Input login tidak valid.',
        },
      },
      { status: 400 }
    );
  }

  const session = authenticateCredentials(parsed.data.username, parsed.data.password);
  if (!session) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Username atau password salah.',
        },
      },
      { status: 401 }
    );
  }

  const token = signSessionToken(session);
  const response = NextResponse.json({
    authenticated: true,
    user: {
      userId: session.userId,
      username: session.username,
      displayName: session.displayName,
      role: session.role,
      unitKerja: session.unitKerja,
    },
  });

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });

  return response;
}
