import type { ExtractedSection } from '@/types/kb';
import { cleanExtractedText, detectStructuralHeading } from './cleaner';

/**
 * Memecah dokumen Markdown menjadi section terstruktur dengan mempertahankan hierarki heading/pasal.
 */
export function parseMarkdownDocument(rawContent: string): ExtractedSection[] {
  const cleaned = cleanExtractedText(rawContent);
  if (!cleaned) return [];

  const lines = cleaned.split('\n');
  const sections: ExtractedSection[] = [];
  const headingStack: Array<{ level: number; title: string }> = [];
  let currentLines: string[] = [];
  let currentSectionTitle = 'Pendahuluan';

  const flushSection = () => {
    const text = cleanExtractedText(currentLines.join('\n'));
    if (text) {
      sections.push({
        section: currentSectionTitle,
        text,
      });
    }
    currentLines = [];
  };

  for (const line of lines) {
    const mdMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (mdMatch) {
      flushSection();
      const level = mdMatch[1].length;
      const title = mdMatch[2].trim();
      while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= level) {
        headingStack.pop();
      }
      headingStack.push({ level, title });
      currentSectionTitle = headingStack.map((h) => h.title).join(' > ');
      currentLines.push(line);
      continue;
    }

    const legalHeading = detectStructuralHeading(line);
    if (legalHeading && currentLines.length > 4) {
      flushSection();
      currentSectionTitle = legalHeading;
    }

    currentLines.push(line);
  }

  flushSection();
  return sections;
}
