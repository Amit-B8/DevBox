import type { PDFDocument } from 'pdf-lib';
import { MAX_OUTPUT_BYTES, MAX_PDF_BYTES, MAX_PDF_PAGES, MAX_SPLIT_PAGES, fileStem } from './file-tools';

export const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function loadPdf(file: Blob): Promise<PDFDocument> {
  if (!file.size || file.size > MAX_PDF_BYTES) throw new Error('Choose a non-empty PDF up to 50 MB.');
  const header = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer());
  if (!header.includes('%PDF-')) throw new Error('This file does not appear to be a PDF.');
  const { PDFDocument } = await import('pdf-lib');
  let document: PDFDocument;
  let pages: number;
  try {
    document = await PDFDocument.load(await file.arrayBuffer(), { throwOnInvalidObject: true });
    pages = document.getPageCount();
  } catch {
    throw new Error('This PDF could not be read. Damaged and password-protected PDFs are not supported; try an unlocked copy.');
  }
  if (!pages || pages > MAX_PDF_PAGES) throw new Error(`Use a PDF with 1–${MAX_PDF_PAGES} pages.`);
  return document;
}

export async function extractPdfPages(source: PDFDocument, indices: number[]) {
  if (!indices.length || indices.some((i) => !Number.isInteger(i) || i < 0 || i >= source.getPageCount())) throw new Error('Choose pages within this PDF.');
  const { PDFDocument } = await import('pdf-lib');
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, [...new Set(indices)]);
  pages.forEach((page) => output.addPage(page));
  const bytes = await output.save();
  if (bytes.byteLength > MAX_OUTPUT_BYTES) throw new Error('The result exceeds 100 MB. Extract fewer pages.');
  return bytes;
}

export async function splitPdfPages(source: PDFDocument, name: string, progress: (completed: number) => void, cancelled: () => boolean) {
  if (source.getPageCount() > MAX_SPLIT_PAGES) throw new Error(`Split-all supports up to ${MAX_SPLIT_PAGES} pages. Extract a smaller range first.`);
  const files: Record<string, Uint8Array> = {};
  let total = 0;
  for (let index = 0; index < source.getPageCount(); index++) {
    if (cancelled()) return null;
    const bytes = await extractPdfPages(source, [index]);
    total += bytes.byteLength;
    if (total > MAX_OUTPUT_BYTES) throw new Error('Separate pages exceed 100 MB. Extract a smaller range first.');
    files[`${fileStem(name)}-page-${String(index + 1).padStart(3, '0')}.pdf`] = bytes;
    progress(index + 1);
    await yieldToBrowser();
  }
  if (cancelled()) return null;
  const { zip } = await import('fflate');
  // PDFs are already compressed: store them without wasting time recompressing.
  return new Promise<Uint8Array>((resolve, reject) => zip(files, { level: 0 }, (error, data) => error ? reject(new Error('Could not package these pages. Try a smaller document.')) : resolve(data)));
}
