import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { ExtractedSection } from '@/types/kb';
import { cleanExtractedText } from './cleaner';

const execFileAsync = promisify(execFile);

export interface OcrResult {
  sections: ExtractedSection[];
  ocrApplied: boolean;
  warnings: string[];
}

/**
 * Menjalankan OCR offline menggunakan Tesseract.js terhadap gambar halaman PDF.
 * Mendukung sidecar folder gambar (`<pdf>.ocr-pages/*.png`) atau rasterisasi offline via `pdftoppm` jika tersedia.
 */
export async function runOfflinePdfOcr(pdfPath: string): Promise<OcrResult> {
  const warnings: string[] = [];
  const sidecarDir = `${pdfPath}.ocr-pages`;
  const tempDir = path.join(process.cwd(), '.ocr-cache', path.basename(pdfPath, path.extname(pdfPath)));

  let imageFiles: string[] = [];

  if (fs.existsSync(sidecarDir)) {
    imageFiles = fs
      .readdirSync(sidecarDir)
      .filter((f) => /\.(png|jpg|jpeg|tiff|bmp)$/i.test(f))
      .sort()
      .map((f) => path.join(sidecarDir, f));
  } else {
    try {
      fs.mkdirSync(tempDir, { recursive: true });
      await execFileAsync('pdftoppm', ['-png', '-r', '200', pdfPath, path.join(tempDir, 'page')]);
      imageFiles = fs
        .readdirSync(tempDir)
        .filter((f) => /\.png$/i.test(f))
        .sort()
        .map((f) => path.join(tempDir, f));
    } catch {
      warnings.push(
        `PDF terdeteksi hasil scan (${path.basename(pdfPath)}), tetapi 'pdftoppm' dan folder sidecar '${path.basename(sidecarDir)}' tidak tersedia untuk rasterisasi offline.`
      );
      return { sections: [], ocrApplied: false, warnings };
    }
  }

  if (imageFiles.length === 0) {
    warnings.push(`Tidak ditemukan halaman gambar untuk OCR pada ${path.basename(pdfPath)}.`);
    return { sections: [], ocrApplied: false, warnings };
  }

  const { createWorker } = await import('tesseract.js');
  const cachePath = path.join(process.cwd(), '.ocr-cache', 'tessdata');
  fs.mkdirSync(cachePath, { recursive: true });

  const worker = await createWorker('eng', 1, {
    cachePath,
  });

  const sections: ExtractedSection[] = [];

  try {
    for (let i = 0; i < imageFiles.length; i++) {
      const result = await worker.recognize(imageFiles[i]);
      const text = cleanExtractedText(result.data.text || '');
      if (text) {
        sections.push({
          pageNumber: i + 1,
          section: `Hasil OCR Halaman ${i + 1}`,
          text,
        });
      }
    }
  } finally {
    await worker.terminate();
  }

  return {
    sections,
    ocrApplied: sections.length > 0,
    warnings,
  };
}
