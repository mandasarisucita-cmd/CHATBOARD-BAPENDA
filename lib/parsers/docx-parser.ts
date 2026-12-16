import mammoth from 'mammoth';
import type { ExtractedSection } from '@/types/kb';
import { cleanExtractedText, detectStructuralHeading } from './cleaner';

/**
 * Mengekstrak teks dari file DOCX menggunakan Mammoth dan mengelompokkan berdasarkan heading/pasal.
 */
export async function parseDocxDocument(buffer: Buffer): Promise<{
  sections: ExtractedSection[];
  warnings: string[];
}> {
  const result = await mammoth.extractRawText({ buffer });
  const warnings = result.messages.map((m) => `[DOCX] ${m.type}: ${m.message}`);
  const cleaned = cleanExtractedText(result.value);

  if (!cleaned) {
    return { sections: [], warnings };
  }

  const lines = cleaned.split('\n');
  const sections: ExtractedSection[] = [];
  let currentSection = 'Isi Dokumen DOCX';
  let currentLines: string[] = [];

  const flush = () => {
    const text = cleanExtractedText(currentLines.join('\n'));
    if (text) {
      sections.push({
        section: currentSection,
        text,
      });
    }
    currentLines = [];
  };

  for (const line of lines) {
    const heading = detectStructuralHeading(line);
    if (heading) {
      flush();
      currentSection = heading;
    }
    currentLines.push(line);
  }

  flush();
  return { sections, warnings };
}
