// Focused checks using Node and the project's existing TypeScript compiler.
// Optional --fixtures writes a ten-page PDF to .next/file-tool-samples for manual testing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import ts from 'typescript';
import { PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { unzipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const modules = new Map();
function loadTs(filename) {
  const fullPath = path.resolve(root, filename);
  if (modules.has(fullPath)) return modules.get(fullPath);
  const exports = {};
  modules.set(fullPath, exports);
  const source = fs.readFileSync(fullPath, 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  // Use this realm: pdf-lib validates arrays with instanceof Array.
  const evaluate = vm.runInThisContext(`(function(exports, require) { ${compiled}\n})`, { filename: fullPath });
  evaluate(exports, (name) => name.startsWith('.') ? loadTs(path.resolve(path.dirname(fullPath), `${name}.ts`)) : require(name));
  return exports;
}
const helpers = loadTs('src/lib/file-tools.ts');
const pdf = loadTs('src/lib/pdf-files.ts');
const images = loadTs('src/lib/browser-images.ts');
const scanner = loadTs('src/lib/document-scanner.ts');
const sharing = loadTs('src/lib/scan-sharing.ts');
const crop = loadTs('src/lib/scan-crop.ts');
const plain = (value) => JSON.parse(JSON.stringify(value));

test('scan sharing checks actual file capability and normalizes PDF filenames', () => {
  const file = new File(['%PDF-1.7'], 'notes.pdf', { type: 'application/pdf' });
  assert.equal(sharing.scanFilename(''), 'devbox-scan.pdf');
  assert.equal(sharing.scanFilename(' Class notes.PDF '), 'Class notes.pdf');
  assert.equal(sharing.scanFilename('../notes'), '---notes.pdf');
  assert.equal(sharing.canShareScan(file, {}), false);
  assert.equal(sharing.canShareScan(file, { share() {} }), false);
  assert.equal(sharing.canShareScan(file, { share() {}, canShare: () => false }), false);
  assert.equal(sharing.canShareScan(file, { share() {}, canShare() { throw new Error('Blocked'); } }), false);
  assert.equal(sharing.canShareScan(file, { share() {}, canShare(data) { assert.deepEqual(data.files, [file]); return true; } }), true);
  assert.equal(sharing.isShareCancelled(new DOMException('Canceled', 'AbortError')), true);
  assert.equal(sharing.isShareCancelled(new Error('Other error')), false);
});

test('scanner crops and rotates without upscaling and rejects invalid edits', () => {
  const edits = { ...scanner.defaultScanEdits, left: 10, right: 20, top: 5, bottom: 15 };
  assert.deepEqual(scanner.scanGeometry(1000, 500, edits), { x: 100, y: 25, cropWidth: 700, cropHeight: 400, width: 700, height: 400 });
  assert.equal(scanner.scanGeometry(1000, 500, { ...edits, rotation: 90 }).width, 400);
  assert.equal(scanner.scanGeometry(1000, 500, { ...edits, rotation: 270 }).height, 700);
  assert.equal(scanner.scanGeometry(2000, 1000, scanner.defaultScanEdits, 800).width, 800);
  for (const invalid of [{ left: -1 }, { top: NaN }, { right: 95 }, { left: 80, right: 20 }, { rotation: 45 }, { filter: 'bad' }]) {
    assert.throws(() => scanner.scanGeometry(1000, 500, { ...edits, ...invalid }));
  }
  assert.throws(() => scanner.scanGeometry(0, 500, edits));
});

test('crop corner resizing stays within the photo and preserves a minimum selection', () => {
  const edges = { top: 10, right: 20, bottom: 20, left: 10 };
  assert.deepEqual(crop.resizeScanCrop(edges, 'top-left', 15, 5), { top: 15, right: 20, bottom: 20, left: 25 });
  assert.deepEqual(crop.resizeScanCrop(edges, 'bottom-right', 10, 5), { top: 10, right: 10, bottom: 15, left: 10 });
  assert.deepEqual(crop.resizeScanCrop(edges, 'top-left', -100, -100), { top: 0, right: 20, bottom: 20, left: 0 });
  const smallest = crop.resizeScanCrop(edges, 'top-left', 1000, 1000);
  assert.equal(smallest.left + smallest.right, 90);
  assert.equal(smallest.top + smallest.bottom, 90);
  assert.deepEqual(crop.resizeScanCrop(edges, 'bottom-right', NaN, 0), edges);
  assert.doesNotThrow(() => scanner.scanGeometry(1000, 500, { ...scanner.defaultScanEdits, ...smallest }));
});

test('crop margins round-trip between source and rotated photo coordinates', () => {
  const edges = { top: 5, right: 15, bottom: 25, left: 35 };
  assert.deepEqual(crop.rotateScanCrop(edges, 90), { top: 35, right: 5, bottom: 15, left: 25 });
  for (const rotation of [0, 90, 180, 270]) {
    assert.deepEqual(crop.rotateScanCrop(crop.rotateScanCrop(edges, rotation), (360 - rotation) % 360), edges);
  }
});

test('scanner filters preserve alpha and keep original colors untouched', () => {
  const pixels = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 128, 255, 255, 255, 255]);
  const original = pixels.slice();
  scanner.filterScanPixels(pixels, 'original');
  assert.deepEqual(pixels, original);
  scanner.filterScanPixels(pixels, 'grayscale');
  assert.equal(pixels[0], 76);
  assert.equal(pixels[0], pixels[1]);
  assert.equal(pixels[7], 128);
  scanner.filterScanPixels(pixels, 'document');
  assert.equal(pixels[4], 0);
  assert.equal(pixels[8], 255);
  assert.equal(pixels[7], 128);
});

test('page ranges: whitespace, single pages, overlapping ranges, and explicit order', () => {
  for (const [input, expected] of [
    ['1', [0]], ['1-3', [0, 1, 2]], ['1,3,5', [0, 2, 4]],
    [' 1 - 3 , 5, 8 - 10 ', [0, 1, 2, 4, 7, 8, 9]],
    ['5,1-3,2,3-5', [4, 0, 1, 2, 3]],
  ]) assert.deepEqual(plain(helpers.parsePageSelection(input, 10)), expected);
});

test('page ranges reject empty, malformed, out-of-range and huge selections', () => {
  for (const input of ['', ' ', '0', '-1', '11', '1-11', '3-1', '1,,2', '1,', '1.5', '1e2', '1-2-3', 'one', '1;2', '99999999999999999999', '1'.repeat(5001)]) {
    assert.throws(() => helpers.parsePageSelection(input, 10), undefined, input);
  }
  for (const count of [0, -1, NaN, Infinity, 1.5]) assert.throws(() => helpers.parsePageSelection('1', count));
});

test('resize preserves aspect ratio, prevents enlargement, and rejects invalid bounds', () => {
  assert.deepEqual(plain(helpers.fitDimensions(4000, 3000, 1000, 1000)), { width: 1000, height: 750 });
  assert.deepEqual(plain(helpers.fitDimensions(3000, 4000, 1000, 1000)), { width: 750, height: 1000 });
  assert.deepEqual(plain(helpers.fitDimensions(100, 50, 200, 200)), { width: 100, height: 50 });
  for (const value of [0, -1, 1.5, NaN, Infinity, 8193]) assert.throws(() => helpers.fitDimensions(100, 100, value, 100));
  assert.throws(() => helpers.validateImageDimensions(6000, 6000));
  helpers.validateImageDimensions(6000, 4000);
});

test('PDF page layout fits without stretching or cropping in every size/orientation', () => {
  for (const [width, height] of [[400, 300], [300, 400], [300, 300], [1, 1]]) {
    for (const size of ['a4', 'letter', 'image']) for (const orientation of ['auto', 'portrait', 'landscape']) {
      const layout = helpers.imagePageLayout(width, height, size, orientation);
      assert.ok(layout.x >= -0.000001 && layout.y >= -0.000001);
      assert.ok(layout.x + layout.width <= layout.pageWidth + 0.000001);
      assert.ok(layout.y + layout.height <= layout.pageHeight + 0.000001);
      assert.ok(Math.abs(layout.width / layout.height - width / height) < 0.000001);
      if (orientation === 'portrait') assert.ok(layout.pageHeight >= layout.pageWidth);
      if (orientation === 'landscape') assert.ok(layout.pageWidth >= layout.pageHeight);
    }
  }
  const fit = helpers.imagePageLayout(400, 300, 'image', 'auto');
  assert.equal(fit.pageWidth, 300);
  assert.equal(fit.pageHeight, 225);
  assert.equal(fit.x, 0);
  assert.equal(fit.y, 0);
});

test('size comparisons report savings, increases and unchanged files truthfully', () => {
  assert.deepEqual(plain(helpers.sizeChange(1000, 600)), { bytes: 400, percent: 40 });
  assert.deepEqual(plain(helpers.sizeChange(1000, 1500)), { bytes: -500, percent: -50 });
  assert.equal(helpers.sizeChange(1000, 1000).percent, 0);
  for (const size of [0, -1, Infinity, NaN]) assert.throws(() => helpers.sizeChange(size, 10));
  assert.equal(helpers.formatBytes(0), '0 B');
  assert.equal(helpers.formatBytes(1024), '1.0 KB');
  assert.equal(helpers.formatBytes(1024 ** 2), '1.0 MB');
  assert.equal(helpers.formatBytes(NaN), 'Unknown size');
  assert.equal(helpers.fileStem('../report.pdf'), '-report');
  assert.equal(helpers.fileStem('.pdf'), 'document');
});

test('image signatures identify JPEG, PNG and WebP without trusting extensions', async () => {
  assert.equal(await images.detectImageFormat(new Blob([new Uint8Array([255, 216, 255, 0])])), 'image/jpeg');
  assert.equal(await images.detectImageFormat(new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])])), 'image/png');
  assert.equal(await images.detectImageFormat(new Blob(['RIFF0000WEBP0000'])), 'image/webp');
  await assert.rejects(images.detectImageFormat(new Blob(['not an image'])), /Unsupported/);
  await assert.rejects(images.detectImageFormat(new Blob([])), /non-empty/);
  await assert.rejects(images.detectImageFormat({ size: helpers.MAX_IMAGE_BYTES + 1 }), /20 MB/);
});

async function fixture() {
  const document = await PDFDocument.create();
  for (let i = 0; i < 5; i++) document.addPage([300 + i * 10, 500]);
  return document;
}

test('actual PDF extraction preserves requested order, deduplicates, and leaves source unchanged', async () => {
  const source = await fixture();
  const loaded = await pdf.loadPdf(new Blob([await source.save()]));
  const bytes = await pdf.extractPdfPages(loaded, helpers.parsePageSelection('5,1-3,2', 5));
  const extracted = await PDFDocument.load(bytes);
  assert.deepEqual(extracted.getPages().map((page) => page.getWidth()), [340, 300, 310, 320]);
  assert.equal(loaded.getPageCount(), 5);
  await assert.rejects(pdf.extractPdfPages(loaded, []));
  await assert.rejects(pdf.extractPdfPages(loaded, [5]));
});

test('actual ZIP output contains one valid PDF per page with readable names', async () => {
  const source = await fixture();
  const progress = [];
  const zip = await pdf.splitPdfPages(source, 'report.pdf', (n) => progress.push(n), () => false);
  const files = unzipSync(zip);
  assert.deepEqual(Object.keys(files), [1, 2, 3, 4, 5].map((n) => `report-page-00${n}.pdf`));
  for (const [index, bytes] of Object.values(files).entries()) {
    const page = await PDFDocument.load(bytes);
    assert.equal(page.getPageCount(), 1);
    assert.equal(page.getPage(0).getWidth(), 300 + index * 10);
  }
  assert.deepEqual(progress, [1, 2, 3, 4, 5]);
});

test('split cancellation and limits stop work instead of returning partial downloads', async () => {
  const source = await fixture();
  let completed = 0;
  assert.equal(await pdf.splitPdfPages(source, 'x', (n) => { completed = n; }, () => completed >= 2), null);
  assert.equal(completed, 2);
  await assert.rejects(pdf.splitPdfPages({ getPageCount: () => 201 }, 'x', () => {}, () => false), /200/);
});

test('invalid, empty, oversized, and encrypted PDFs fail with understandable messages', async () => {
  await assert.rejects(pdf.loadPdf(new Blob([])), /non-empty/);
  await assert.rejects(pdf.loadPdf(new Blob(['ordinary text'])), /does not appear/);
  await assert.rejects(pdf.loadPdf(new Blob(['%PDF-1.7 damaged document'])), /could not be read/);
  await assert.rejects(pdf.loadPdf({ size: helpers.MAX_PDF_BYTES + 1 }), /50 MB/);
  const encrypted = await fixture();
  encrypted.context.trailerInfo.Encrypt = encrypted.context.register(encrypted.context.obj({ Filter: PDFName.of('Standard') }));
  await assert.rejects(pdf.loadPdf(new Blob([await encrypted.save()])), /password-protected/);
});

if (process.argv.includes('--fixtures')) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 10; i++) document.addPage([595.28, 841.89]).drawText(`DevBox sample - Page ${i}`, { x: 50, y: 750, size: 24, font });
  const folder = path.join(root, '.next', 'file-tool-samples');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'ten-pages.pdf'), await document.save());
  console.log(`Manual PDF fixture: ${path.join(folder, 'ten-pages.pdf')}`);
}
