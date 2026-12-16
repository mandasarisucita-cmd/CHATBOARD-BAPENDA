import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/access-control/auth';
import { canUseChatMode } from '@/lib/access-control/policy';
import { checkRateLimit, extractClientIp } from '@/lib/access-control/rate-limit';
import { GeminiApiError, GeminiConfigError } from '@/lib/gemini/client';
import { executeRagChat } from '@/lib/retrieval/rag-engine';

export const runtime = 'nodejs';

const chatRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, 'Pertanyaan minimal 3 karakter.')
    .max(1500, 'Pertanyaan maksimal 1500 karakter.'),
  mode: z.enum(['PUBLIC', 'INTERNAL']),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(1200),
      })
    )
    .max(6, 'Riwayat percakapan dibatasi maksimal 6 pesan terakhir.')
    .optional()
    .default([]),
});

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req.headers);
  const limit = checkRateLimit(`chat:${ip}`, 20, 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: `Batas permintaan chat tercapai. Silakan tunggu ${limit.retryAfterSeconds} detik.`,
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: 'INVALID_JSON', message: 'Format payload harus JSON valid.' } },
      { status: 400 }
    );
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Input pertanyaan tidak valid.',
        },
      },
      { status: 400 }
    );
  }

  const session = getSessionFromRequest(req);
  const accessCheck = canUseChatMode(parsed.data.mode, session);
  if (!accessCheck.allowed) {
    return NextResponse.json(
      {
        error: {
          code: session ? 'FORBIDDEN_MODE' : 'UNAUTHORIZED_MODE',
          message: accessCheck.reason || 'Akses ke mode INTERNAL ditolak.',
        },
      },
      { status: session ? 403 : 401 }
    );
  }

  try {
    const result = await executeRagChat({
      question: parsed.data.question,
      mode: parsed.data.mode,
      history: parsed.data.history,
      session,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof GeminiConfigError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: 'Layanan AI belum dikonfigurasi: GEMINI_API_KEY belum tersedia di server.',
          },
        },
        { status: 503 }
      );
    }

    if (error instanceof GeminiApiError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        { status: error.statusCode }
      );
    }

    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pemrosesan RAG.';
    return NextResponse.json(
      {
        error: {
          code: 'CHAT_ENGINE_ERROR',
          message,
        },
      },
      { status: 500 }
    );
  }
}
