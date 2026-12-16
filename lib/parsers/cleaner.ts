/**
 * Membersihkan teks hasil ekstraksi dokumen tanpa merusak struktur paragraf dan pasal.
 */
export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\t\f\v]+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n[ ]+/g, '\n')
    .replace(/[ ]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Mendeteksi nama bagian atau pasal yang relevan dari satu baris teks.
 */
export function detectStructuralHeading(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const mdHeading = trimmed.match(/^#{1,4}\s+(.+)$/);
  if (mdHeading) {
    return mdHeading[1].trim();
  }

  const legalHeading = trimmed.match(
    /^(BAB\s+[IVXLCDM]+(?:\s*[-–:]\s*.*)?|Bagian\s+(?:Kesatu|Kedua|Ketiga|Keempat|Kelima|\d+)(?:\s*[-–:]\s*.*)?|Pasal\s+\d+[A-Z]?(?:\s*[-–:]\s*.*)?)$/i
  );
  if (legalHeading) {
    return legalHeading[1].trim();
  }

  return null;
}
