import type { ExtractedSection } from '@/types/kb';
import { cleanExtractedText, detectStructuralHeading } from './cleaner';
import { runOfflinePdfOcr } from './ocr-service';

interface PdfParseOptions {
  enableOcr?: boolean;
  requiresOcr?: boolean;
  filePath?: string;
}

/**
 * Mengekstrak teks PDF per halaman menggunakan pdfjs-dist, dengan fallback OCR offline untuk PDF scan.
 */
export async function parsePdfDocument(
  buffer: Buffer,
  options: PdfParseOptions = {}
): Promise<{
  sections: ExtractedSection[];
  ocrApplied: boolean;
  warnings: string[];
}> {
  const warnings: string[] = [];
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const pageSections: ExtractedSection[] = [];
  let totalChars = 0;

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();

    const strings: string[] = [];
    for (const item of content.items) {
      if ('str' in item && typeof item.str === 'string') {
        strings.push(item.str);
        if ('hasEOL' in item && item.hasEOL) {
          strings.push('\n');
        } else {
          strings.push(' ');
        }
      }
    }

    const pageText = cleanExtractedText(strings.join(''));
    totalChars += pageText.length;

    if (pageText) {
      const firstLine = pageText.split('\n')[0] || '';
      const heading = detectStructuralHeading(firstLine);
      pageSections.push({
        pageNumber: pageNum,
        section: heading ?? `Halaman ${pageNum}`,
        text: pageText,
      });
    }
  }

  const avgCharsPerPage = pdfDoc.numPages > 0 ? totalChars / pdfDoc.numPages : 0;
  const looksScanned = options.requiresOcr || avgCharsPerPage < 40;

  if (looksScanned && options.enableOcr && options.filePath) {
    const ocrResult = await runOfflinePdfOcr(options.filePath);
    warnings.push(...ocrResult.warnings);
    if (ocrResult.ocrApplied && ocrResult.sections.length > 0) {
      return {
        sections: ocrResult.sections,
        ocrApplied: true,
        warnings,
      };
    }
  } else if (looksScanned && pageSections.length === 0) {
    warnings.push(
      'PDF tampak seperti dokumen hasil scan tanpa lapisan teks. Jalankan extract-documents dengan opsi --ocr secara offline.'
    );
  }

  return {
    sections: pageSections,
    ocrApplied: false,
    warnings,
  };
}
