import type { ExtractedDocument, KnowledgeChunk, KnowledgeManifestEntry } from '@/types/kb';

export const DEFAULT_TARGET_TOKENS = 700;
export const DEFAULT_OVERLAP_TOKENS = 100;

/**
 * Mengestimasi jumlah token dari teks berbahasa Indonesia/Inggris secara konsisten.
 */
export function estimateTokenCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const wordCount = trimmed.split(/\s+/).length;
  const charEstimate = Math.ceil(trimmed.length / 4);
  const wordEstimate = Math.ceil(wordCount * 1.3);
  return Math.max(1, Math.round((charEstimate + wordEstimate) / 2));
}

function splitParagraphsWithFallback(text: string, maxTokens: number): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units: string[] = [];
  for (const para of paragraphs) {
    if (estimateTokenCount(para) <= maxTokens) {
      units.push(para);
      continue;
    }

    // Jika satu paragraf lebih besar dari maxTokens, pecah per kalimat/baris.
    const sentences = para
      .split(/(?<=[.!?])\s+|\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    let current = '';
    for (const sentence of sentences) {
      const candidate = current ? `${current} ${sentence}` : sentence;
      if (estimateTokenCount(candidate) <= maxTokens) {
        current = candidate;
      } else {
        if (current) units.push(current);
        if (estimateTokenCount(sentence) <= maxTokens) {
          current = sentence;
        } else {
          // Pemecahan darurat per kata untuk kalimat sangat panjang
          const words = sentence.split(/\s+/);
          let wordBuf: string[] = [];
          for (const word of words) {
            const next = [...wordBuf, word].join(' ');
            if (estimateTokenCount(next) > maxTokens && wordBuf.length > 0) {
              units.push(wordBuf.join(' '));
              wordBuf = [word];
            } else {
              wordBuf.push(word);
            }
          }
          current = wordBuf.join(' ');
        }
      }
    }
    if (current) units.push(current);
  }

  return units;
}

function buildOverlapTail(text: string, overlapTokens: number): string {
  if (overlapTokens <= 0) return '';
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return '';

  const approxOverlapWords = Math.max(10, Math.floor(overlapTokens / 1.3));
  if (words.length <= approxOverlapWords) {
    return text.trim();
  }
  return words.slice(words.length - approxOverlapWords).join(' ');
}

export interface ChunkingOptions {
  targetTokens?: number;
  overlapTokens?: number;
}

/**
 * Memecah dokumen hasil ekstraksi menjadi chunk berukuran ~700 token dengan overlap ~100 token
 * sambil mempertahankan metadata halaman dan bagian/pasal.
 */
export function chunkExtractedDocument(
  entry: KnowledgeManifestEntry,
  extracted: ExtractedDocument,
  options: ChunkingOptions = {}
): Omit<KnowledgeChunk, 'embedding'>[] {
  const targetTokens = options.targetTokens ?? DEFAULT_TARGET_TOKENS;
  const overlapTokens = options.overlapTokens ?? DEFAULT_OVERLAP_TOKENS;

  const chunks: Omit<KnowledgeChunk, 'embedding'>[] = [];
  let chunkIndex = 0;

  for (const section of extracted.sections) {
    const units = splitParagraphsWithFallback(section.text, targetTokens);
    if (units.length === 0) continue;

    let currentParts: string[] = [];

    const pushChunk = (rawText: string) => {
      const content = rawText.trim();
      if (!content) return;
      chunks.push({
        chunkId: `${entry.documentId}-v${entry.version}-c${String(chunkIndex + 1).padStart(3, '0')}`,
        documentId: entry.documentId,
        documentTitle: entry.title,
        documentNumber: entry.documentNumber,
        version: entry.version,
        effectiveDate: entry.effectiveDate,
        status: entry.status,
        category: entry.category,
        accessMode: entry.accessMode,
        workUnit: entry.workUnit,
        pageNumber: section.pageNumber,
        section: section.section,
        chunkIndex,
        tokenEstimate: estimateTokenCount(content),
        content,
      });
      chunkIndex += 1;
    };

    for (const unit of units) {
      const candidate = [...currentParts, unit].join('\n\n');
      if (estimateTokenCount(candidate) <= targetTokens || currentParts.length === 0) {
        currentParts.push(unit);
      } else {
        const finalized = currentParts.join('\n\n');
        pushChunk(finalized);
        const overlap = buildOverlapTail(finalized, overlapTokens);
        currentParts = overlap ? [overlap, unit] : [unit];
      }
    }

    if (currentParts.length > 0) {
      pushChunk(currentParts.join('\n\n'));
    }
  }

  return chunks;
}
