import ExcelJS from 'exceljs';
import type { ExtractedSection } from '@/types/kb';
import { cleanExtractedText } from './cleaner';

function formatCellValue(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
    if ('result' in value && value.result !== undefined) {
      return String(value.result).trim();
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join('').trim();
    }
  }
  return String(value).trim();
}

/**
 * Mengekstrak seluruh worksheet XLSX menjadi tabel Markdown terstruktur per sheet.
 */
export async function parseXlsxDocument(buffer: Buffer): Promise<ExtractedSection[]> {
  const workbook = new ExcelJS.Workbook();
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  await workbook.xlsx.load(arrayBuffer);

  const sections: ExtractedSection[] = [];

  workbook.eachSheet((worksheet, sheetId) => {
    const rows: string[] = [];
    let headers: string[] = [];

    worksheet.eachRow((row, rowNumber) => {
      const values = (row.values as ExcelJS.CellValue[]).slice(1).map(formatCellValue);
      const nonEmpty = values.some((cell) => cell.length > 0);
      if (!nonEmpty) return;

      if (rowNumber === 1 || headers.length === 0) {
        headers = values.map((v, idx) => v || `Kolom ${idx + 1}`);
        rows.push(`| ${headers.join(' | ')} |`);
        rows.push(`| ${headers.map(() => '---').join(' | ')} |`);
      } else {
        const padded = headers.map((_, idx) => values[idx] ?? '');
        rows.push(`| ${padded.join(' | ')} |`);
      }
    });

    const text = cleanExtractedText(rows.join('\n'));
    if (text) {
      sections.push({
        pageNumber: sheetId,
        section: `Sheet: ${worksheet.name}`,
        text,
      });
    }
  });

  return sections;
}
