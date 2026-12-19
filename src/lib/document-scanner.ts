import { readImage, encodeImage } from './browser-images';
import { fitDimensions, imagePageLayout, MAX_OUTPUT_BYTES, type PdfPageSize } from './file-tools';
import { yieldToBrowser } from './pdf-files';

export const MAX_SCAN_PAGES = 20;
export const MAX_SCAN_BYTES = 40 * 1024 * 1024;
export const SCAN_MAX_EDGE = 2000;
export type ScanFilter = 'original' | 'grayscale' | 'document';
export type ScanEdits = { top: number; right: number; bottom: number; left: number; rotation: number; filter: ScanFilter };
export const defaultScanEdits: ScanEdits = { top: 0, right: 0, bottom: 0, left: 0, rotation: 0, filter: 'original' };

export function scanGeometry(width: number, height: number, edits: ScanEdits, maxEdge = SCAN_MAX_EDGE) {
  if (![width, height, maxEdge].every((value) => Number.isSafeInteger(value) && value > 0) || maxEdge > SCAN_MAX_EDGE) {
    throw new Error('Invalid scan dimensions.');
  }
  if (![edits.top, edits.right, edits.bottom, edits.left].every((value) => Number.isFinite(value) && value >= 0 && value <= 90) ||
      edits.left + edits.right > 90 || edits.top + edits.bottom > 90 ||
      ![0, 90, 180, 270].includes(edits.rotation) || !['original', 'grayscale', 'document'].includes(edits.filter)) {
    throw new Error('Invalid crop or rotation.');
  }
  const x = Math.floor(width * edits.left / 100);
  const y = Math.floor(height * edits.top / 100);
  const cropWidth = Math.max(1, width - x - Math.floor(width * edits.right / 100));
  const cropHeight = Math.max(1, height - y - Math.floor(height * edits.bottom / 100));
  const swapped = edits.rotation === 90 || edits.rotation === 270;
  const dimensions = fitDimensions(swapped ? cropHeight : cropWidth, swapped ? cropWidth : cropHeight, maxEdge, maxEdge);
  return { x, y, cropWidth, cropHeight, ...dimensions };
}

export function filterScanPixels(data: Uint8ClampedArray, filter: ScanFilter) {
  if (filter === 'original') return;
  for (let index = 0; index < data.length; index += 4) {
    const gray = 0.299 * data[index] + 0.587 * data[index + 1] + 0.114 * data[index + 2];
    // A modest contrast increase keeps handwriting detail instead of thresholding it away.
    const value = filter === 'document' ? Math.min(255, Math.max(0, (gray - 128) * 1.5 + 150)) : gray;
    data[index] = data[index + 1] = data[index + 2] = value;
  }
}

export async function normalizeScan(file: Blob) {
  const decoded = await readImage(file);
  try {
    const { width, height } = fitDimensions(decoded.width, decoded.height, SCAN_MAX_EDGE, SCAN_MAX_EDGE);
    return await encodeImage(decoded.image, width, height, 'image/jpeg', 0.92);
  } finally { decoded.dispose(); }
}

export async function renderScan(file: Blob, edits: ScanEdits, canvas: HTMLCanvasElement, maxEdge = SCAN_MAX_EDGE) {
  const decoded = await readImage(file);
  try {
    const geometry = scanGeometry(decoded.width, decoded.height, edits, maxEdge);
    canvas.width = geometry.width;
    canvas.height = geometry.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not create a page preview.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(edits.rotation * Math.PI / 180);
    const swapped = edits.rotation === 90 || edits.rotation === 270;
    const drawWidth = swapped ? canvas.height : canvas.width;
    const drawHeight = swapped ? canvas.width : canvas.height;
    context.drawImage(decoded.image, geometry.x, geometry.y, geometry.cropWidth, geometry.cropHeight,
      -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    context.restore();
    if (edits.filter !== 'original') {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      filterScanPixels(pixels.data, edits.filter);
      context.putImageData(pixels, 0, 0);
    }
    return geometry;
  } finally { decoded.dispose(); }
}

export async function scanJpeg(file: Blob, edits: ScanEdits, maxEdge = SCAN_MAX_EDGE) {
  const canvas = document.createElement('canvas');
  try {
    const { width, height } = await renderScan(file, edits, canvas, maxEdge);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob || blob.type !== 'image/jpeg') throw new Error('Could not encode this page. Try a smaller photo.');
    return { blob, width, height };
  } finally { canvas.width = canvas.height = 0; }
}

export async function createScanPdf(pages: { blob: Blob; edits: ScanEdits }[], size: PdfPageSize,
  cancelled: () => boolean, progress: (completed: number) => void) {
  if (!pages.length || pages.length > MAX_SCAN_PAGES) throw new Error('Add between 1 and 20 pages.');
  const { PDFDocument } = await import('pdf-lib');
  if (cancelled()) return null;
  const pdf = await PDFDocument.create();
  pdf.setTitle('Scanned document');
  pdf.setCreator('DevBox');
  let total = 0;
  for (let index = 0; index < pages.length; index++) {
    if (cancelled()) return null;
    const { blob, width, height } = await scanJpeg(pages[index].blob, pages[index].edits);
    if (cancelled()) return null;
    total += blob.size;
    if (total > MAX_OUTPUT_BYTES) throw new Error('This PDF is too large. Use fewer pages.');
    const image = await pdf.embedJpg(await blob.arrayBuffer());
    const layout = imagePageLayout(width, height, size, 'auto');
    const page = pdf.addPage([layout.pageWidth, layout.pageHeight]);
    page.drawImage(image, { x: layout.x, y: layout.y, width: layout.width, height: layout.height });
    progress(index + 1);
    await yieldToBrowser();
  }
  if (cancelled()) return null;
  const bytes = await pdf.save();
  if (bytes.byteLength > MAX_OUTPUT_BYTES) throw new Error('This PDF is too large. Use fewer pages.');
  return cancelled() ? null : bytes;
}
