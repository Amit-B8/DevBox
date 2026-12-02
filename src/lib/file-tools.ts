export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 24_000_000;
export const MAX_IMAGE_EDGE = 8192;
export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PDF_PAGES = 500;
export const MAX_SPLIT_PAGES = 200;
export const MAX_OUTPUT_BYTES = 100 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown size';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sizeChange(original: number, output: number) {
  if (!Number.isFinite(original) || original <= 0 || !Number.isFinite(output) || output < 0) throw new Error('Invalid file sizes.');
  return { bytes: original - output, percent: ((original - output) / original) * 100 };
}

export function fileStem(name: string) {
  const printable = Array.from(name).map((character) => character.charCodeAt(0) < 32 ? '-' : character).join('');
  return printable.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*]/g, '-').replace(/^\.+|[. ]+$/g, '').slice(0, 80) || 'document';
}

// Preserve selection order; a page appears only once, even in overlapping ranges.
export function parsePageSelection(input: string, pageCount: number): number[] {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1) throw new Error('This document has no readable pages.');
  if (!input.trim()) throw new Error('Enter at least one page number or range.');
  if (input.length > 5000) throw new Error('Page selection is too long. Use ranges such as 1-10.');
  const selected = new Set<number>();
  for (const part of input.split(',')) {
    const match = part.trim().match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!match) throw new Error('Use page numbers and ascending ranges separated by commas, such as 1-3,5.');
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end > pageCount || start > pageCount) {
      throw new Error(`Page numbers must be between 1 and ${pageCount}.`);
    }
    if (end < start) throw new Error('Ranges must run from a lower page to a higher page, such as 2-5.');
    for (let page = start; page <= end; page++) selected.add(page - 1);
  }
  return [...selected];
}

export function validateImageDimensions(width: number, height: number) {
  if (![width, height].every((n) => Number.isSafeInteger(n) && n > 0)) throw new Error('Image dimensions must be positive whole numbers.');
  if (width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE || width * height > MAX_IMAGE_PIXELS) {
    throw new Error('Image is too large to process here. Use at most 24 megapixels and 8,192 pixels on either edge.');
  }
}

export function fitDimensions(width: number, height: number, maxWidth: number, maxHeight: number) {
  validateImageDimensions(width, height);
  validateImageDimensions(maxWidth, maxHeight);
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export type PdfPageSize = 'a4' | 'letter' | 'image';
export type PdfOrientation = 'auto' | 'portrait' | 'landscape';

export function imagePageLayout(width: number, height: number, size: PdfPageSize, orientation: PdfOrientation) {
  validateImageDimensions(width, height);
  let [pageWidth, pageHeight] = size === 'a4' ? [595.28, 841.89] : size === 'letter' ? [612, 792] : [width * 0.75, height * 0.75];
  const landscape = orientation === 'landscape' || (orientation === 'auto' && width > height);
  [pageWidth, pageHeight] = landscape ? [Math.max(pageWidth, pageHeight), Math.min(pageWidth, pageHeight)] : [Math.min(pageWidth, pageHeight), Math.max(pageWidth, pageHeight)];
  const margin = size === 'image' ? 0 : 24;
  const scale = Math.min((pageWidth - margin * 2) / width, (pageHeight - margin * 2) / height);
  const imageWidth = width * scale;
  const imageHeight = height * scale;
  return { pageWidth, pageHeight, x: (pageWidth - imageWidth) / 2, y: (pageHeight - imageHeight) / 2, width: imageWidth, height: imageHeight };
}
