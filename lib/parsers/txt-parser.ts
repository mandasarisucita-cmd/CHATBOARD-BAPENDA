import type { ExtractedSection } from '@/types/kb';
import { cleanExtractedText, detectStructuralHeading } from './cleaner';

/**
 * Memecah dokumen TXT menjadi section dengan deteksi penanda [Halaman X] dan Bagian/Pasal.
 */
export function parseTxtDocument(rawContent: string): ExtractedSection[] {
  const cleaned = cleanExtractedText(rawContent);
  if (!cleaned) return [];

  const lines = cleaned.split('\n');
  const sections: ExtractedSection[] = [];
  let currentPage: number | undefined = 1;
  let currentSection: string | undefined = 'Isi Dokumen';
  let buffer: string[] = [];

  const flush = () => {
    const text = cleanExtractedText(buffer.join('\n'));
    if (text) {
      sections.push({
        pageNumber: currentPage,
        section: currentSection,
        text,
      });
    }
    buffer = [];
  };

  for (const line of lines) {
    const pageMatch = line.match(/^\[(?:Halaman|Page)\s+(\d+)\]$/i);
    if (pageMatch) {
      flush();
      currentPage = Number(pageMatch[1]);
      continue;
    }

    const heading = detectStructuralHeading(line);
    if (heading) {
      flush();
      currentSection = heading;
    }

    buffer.push(line);
  }

  flush();
  return sections;
}
