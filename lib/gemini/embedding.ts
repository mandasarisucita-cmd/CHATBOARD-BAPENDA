import crypto from 'crypto';
import { createGeminiClient, getGeminiConfig, normalizeGeminiError } from './client';

export type EmbeddingTaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';

/**
 * Normalisasi L2 agar cosine similarity akurat dan stabil secara numerik.
 */
export function normalizeVector(vector: number[]): number[] {
  let normSq = 0;
  for (let i = 0; i < vector.length; i++) {
    normSq += vector[i] * vector[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) return vector;
  return vector.map((v) => v / norm);
}

/**
 * Menghasilkan embedding deterministik lokal (feature hashing n-gram) khusus untuk pengujian struktur/offline
 * ketika GEMINI_API_KEY belum tersedia dan fallback lokal diizinkan secara eksplisit.
 */
export function generateLocalHashEmbedding(text: string, dimensions = 768): number[] {
  const vec = new Array<number>(dimensions).fill(0);
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return vec;

  const words = normalized.split(' ');
  const features: string[] = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    features.push(`${words[i]}_${words[i + 1]}`);
  }
  for (const w of words) {
    if (w.length >= 4) {
      for (let i = 0; i <= w.length - 3; i++) {
        features.push(`tri:${w.slice(i, i + 3)}`);
      }
    }
  }

  for (const feat of features) {
    const digest = crypto.createHash('sha256').update(feat).digest();
    const bucket = digest.readUInt32BE(0) % dimensions;
    const sign = (digest[4] & 1) === 0 ? 1 : -1;
    vec[bucket] += sign;
  }

  return normalizeVector(vec);
}

/**
 * Menghasilkan vektor embedding menggunakan model Gemini `gemini-embedding-001` dengan dimensi 768.
 */
export async function embedTextWithGemini(
  text: string,
  taskType: EmbeddingTaskType = 'RETRIEVAL_QUERY'
): Promise<{ embedding: number[]; model: string; provider: 'gemini' }> {
  const config = getGeminiConfig();
  const ai = createGeminiClient();

  try {
    const response = await ai.models.embedContent({
      model: config.embeddingModel,
      contents: text,
      config: {
        outputDimensionality: config.embeddingDimensions,
        taskType,
      },
    });

    const values = response.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new Error('Gemini embedContent mengembalikan vektor kosong.');
    }

    return {
      embedding: normalizeVector(values),
      model: config.embeddingModel,
      provider: 'gemini',
    };
  } catch (error) {
    throw normalizeGeminiError(error);
  }
}

/**
 * Menghasilkan embedding secara batch untuk proses lokal pembangunan Knowledge Base.
 */
export async function embedBatchWithGemini(
  texts: string[],
  taskType: EmbeddingTaskType = 'RETRIEVAL_DOCUMENT'
): Promise<number[][]> {
  const results: number[][] = [];
  for (const text of texts) {
    const res = await embedTextWithGemini(text, taskType);
    results.push(res.embedding);
  }
  return results;
}
