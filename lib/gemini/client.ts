import { GoogleGenAI } from '@google/genai';

export class GeminiConfigError extends Error {
  readonly code = 'GEMINI_NOT_CONFIGURED';
  constructor(message = 'GEMINI_API_KEY belum dikonfigurasi pada server.') {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export class GeminiApiError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 502, code = 'GEMINI_API_ERROR') {
    super(message);
    this.name = 'GeminiApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const chatModel = process.env.GEMINI_CHAT_MODEL?.trim() || 'gemini-2.5-flash';
  const embeddingModel = process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
  const rawDim = Number(process.env.GEMINI_EMBEDDING_DIMENSIONS || '768');
  const embeddingDimensions = Number.isFinite(rawDim) && rawDim > 0 ? rawDim : 768;

  return {
    hasApiKey: Boolean(apiKey && apiKey !== 'your_gemini_api_key_here'),
    apiKey: apiKey || '',
    chatModel,
    embeddingModel,
    embeddingDimensions,
  };
}

export function createGeminiClient(): GoogleGenAI {
  const config = getGeminiConfig();
  if (!config.hasApiKey) {
    throw new GeminiConfigError();
  }
  return new GoogleGenAI({ apiKey: config.apiKey });
}

/**
 * Mengonversi error dari Gemini SDK menjadi pesan aman tanpa membocorkan API key atau detail internal sensitif.
 */
export function normalizeGeminiError(error: unknown): GeminiApiError {
  if (error instanceof GeminiConfigError) {
    return new GeminiApiError(error.message, 503, error.code);
  }
  if (error instanceof GeminiApiError) {
    return error;
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api key') || lower.includes('permission') || lower.includes('401') || lower.includes('403')) {
    return new GeminiApiError(
      'Otentikasi ke layanan Gemini API gagal. Periksa konfigurasi GEMINI_API_KEY di server.',
      502,
      'GEMINI_AUTH_ERROR'
    );
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return new GeminiApiError(
      'Kuota atau batas permintaan Gemini API sementara terlampaui. Silakan coba beberapa saat lagi.',
      429,
      'GEMINI_RATE_LIMIT'
    );
  }
  if (lower.includes('timeout') || lower.includes('network') || lower.includes('fetch')) {
    return new GeminiApiError(
      'Koneksi ke layanan Gemini API mengalami gangguan atau timeout.',
      504,
      'GEMINI_UPSTREAM_TIMEOUT'
    );
  }

  return new GeminiApiError(
    'Terjadi kesalahan saat memproses permintaan ke Gemini API.',
    502,
    'GEMINI_API_ERROR'
  );
}
