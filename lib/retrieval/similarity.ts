/**
 * Menghitung cosine similarity antara dua vektor berdimensi sama menggunakan TypeScript murni.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;

  return dot / denom;
}

/**
 * Skor kecocokan leksikal ringan untuk memperkuat penangkapan nomor peraturan/istilah teknis spesifik.
 */
export function lexicalOverlapScore(query: string, chunkText: string): number {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  if (tokens.length === 0) return 0;

  const lowerChunk = chunkText.toLowerCase();
  let matched = 0;
  for (const token of new Set(tokens)) {
    if (lowerChunk.includes(token)) {
      matched += 1;
    }
  }

  return matched / new Set(tokens).size;
}
