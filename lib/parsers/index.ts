import fs from 'fs';
import path from 'path';
import type { ExtractedDocument, KnowledgeManifestEntry } from '@/types/kb';
import { parseMarkdownDocument } from './markdown-parser';
import { parseTxtDocument } from './txt-parser';
import { parseDocxDocument } from './docx-parser';
import { parseXlsxDocument } from './xlsx-parser';
import { parsePdfDocument } from './pdf-parser';

export interface ExtractOptions {
  enableOcr?: boolean;
}

/**
 * Memilih parser sesuai format dokumen pada manifest dan menghasilkan section terstruktur.
 */
export async function extractDocumentFromManifest(
  entry: KnowledgeManifestEntry,
  kbRootDir: string,
  options: ExtractOptions = {}
): Promise<ExtractedDocument> {
  const fullPath = path.resolve(kbRootDir, entry.sourcePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`File sumber tidak ditemukan: ${entry.sourcePath}`);
  }

  const buffer = fs.readFileSync(fullPath);
  let sections = [];
  let ocrApplied = false;
  const warnings: string[] = [];

  switch (entry.format) {
    case 'markdown': {
      sections = parseMarkdownDocument(buffer.toString('utf8'));
      break;
    }
    case 'txt': {
      sections = parseTxtDocument(buffer.toString('utf8'));
      break;
    }
    case 'docx': {
      const res = await parseDocxDocument(buffer);
      sections = res.sections;
      warnings.push(...res.warnings);
      break;
    }
    case 'xlsx': {
      sections = await parseXlsxDocument(buffer);
      break;
    }
    case 'pdf': {
      const res = await parsePdfDocument(buffer, {
        enableOcr: options.enableOcr ?? false,
        requiresOcr: entry.requiresOcr,
        filePath: fullPath,
      });
      sections = res.sections;
      ocrApplied = res.ocrApplied;
      warnings.push(...res.warnings);
      break;
    }
    default: {
      throw new Error(`Format dokumen tidak didukung: ${String(entry.format)}`);
    }
  }

  const rawCharacterCount = sections.reduce((sum, s) => sum + s.text.length, 0);
  if (rawCharacterCount === 0) {
    throw new Error(`Ekstraksi menghasilkan teks kosong untuk dokumen ${entry.documentId}`);
  }

  return {
    documentId: entry.documentId,
    sourcePath: entry.sourcePath,
    format: entry.format,
    ocrApplied,
    rawCharacterCount,
    sections,
    warnings,
  };
}
