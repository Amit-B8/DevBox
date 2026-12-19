import fs from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';

// Build a real image in the browser instead of committing generated fixtures.
async function photo(page: Page, width = 400, height = 600) {
  const bytes = await page.evaluate(async ({ width, height }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#f0e0d0'; context.fillRect(0, 0, width, height);
    context.fillStyle = '#bb2020'; context.fillRect(width / 4, height / 4, width / 2, height / 2);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, { width, height });
  return { name: 'document.png', mimeType: 'image/png', buffer: Buffer.from(bytes) };
}

async function mockCamera(page: Page, mode: 'allow' | 'deny' | 'pending' = 'allow') {
  await page.addInitScript((mode) => {
    const state = { requests: 0, stops: 0, audio: undefined as MediaStreamConstraints['audio'], grant: () => {} };
    Object.defineProperty(window, '__scannerCamera', { value: state });
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: async (constraints: MediaStreamConstraints) => {
      state.requests++;
      state.audio = constraints.audio;
      if (mode === 'deny') throw new DOMException('Denied', 'NotAllowedError');
      if (mode === 'pending') await new Promise<void>((resolve) => { state.grant = resolve; });
      const canvas = document.createElement('canvas');
      canvas.width = 400; canvas.height = 600;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#ece5d9'; context.fillRect(0, 0, 400, 600);
      context.fillStyle = '#333333'; context.fillRect(40, 100, 320, 8);
      const stream = canvas.captureStream(10);
      stream.getTracks().forEach((track) => {
        const original = track.stop.bind(track);
        track.stop = () => { state.stops++; original(); };
      });
      // Keep the source alive for the duration of this document.
      Object.defineProperty(window, '__scannerSource', { value: canvas, configurable: true });
      return stream;
    } });
  }, mode);
}

async function cameraState(page: Page) {
  return page.evaluate(() => (window as unknown as { __scannerCamera: { requests: number; stops: number; audio: boolean } }).__scannerCamera);
}

test('scanner uploads, previews edits, exports ordered pages, invalidates downloads, and clears', async ({ page }) => {
  await page.goto('/research/document-scanner/');
  await expect(page.getByRole('heading', { level: 1, name: 'Document Scanner' })).toBeVisible();
  const first = await photo(page);
  const second = await photo(page, 800, 400);
  await page.locator('input[type=file]').setInputFiles([first, { ...second, name: 'second.png' }]);
  await expect(page.getByRole('heading', { name: 'Pages (2 / 20)' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit page 1', exact: true }).click();
  const editor = page.getByRole('region', { name: 'Edit page 1' });
  await expect(editor.getByText('Preview updated.')).toBeVisible();
  const corner = editor.getByRole('button', { name: 'top left crop corner' });
  await corner.focus();
  for (let step = 0; step < 10; step++) await page.keyboard.press('ArrowRight');
  await editor.getByRole('button', { name: 'Rotate right' }).click();
  await editor.getByText('More options', { exact: true }).click();
  await editor.getByLabel('Page filter').selectOption('grayscale');
  await expect(editor.getByText('Preview updated.')).toBeVisible();
  await expect.poll(async () => editor.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
    return data[0] === data[1] && data[1] === data[2];
  })).toBe(true);
  await editor.getByRole('button', { name: 'Save page' }).click();
  await expect(editor).toHaveCount(0);
  await page.getByRole('button', { name: 'Move page 2 up' }).click();
  await page.getByText('PDF options', { exact: true }).click();
  await page.getByLabel('PDF page size').selectOption('image');
  await page.getByLabel('File name').fill('class-notes');
  await page.getByRole('button', { name: 'Create scanned PDF' }).click();
  const link = page.getByRole('link', { name: /Download PDF/ });
  await expect(link).toBeVisible();
  const event = page.waitForEvent('download');
  await link.click();
  const download = await event;
  expect(download.suggestedFilename()).toBe('class-notes.pdf');
  const pdf = await PDFDocument.load(await fs.readFile((await download.path())!));
  expect(pdf.getPageCount()).toBe(2);
  // Second upload moves first; first upload is cropped from 400 to 360 and rotated.
  expect(pdf.getPages().map((item) => [item.getWidth(), item.getHeight()])).toEqual([[600, 300], [450, 270]]);
  await page.getByRole('button', { name: 'Remove page 1' }).click();
  await expect(link).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pages (1 / 20)' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear all pages' }).click();
  await page.getByRole('button', { name: 'Yes, clear pages' }).click();
  await expect(page.getByRole('button', { name: 'Create scanned PDF' })).toHaveCount(0);
});

test('scanner rejects invalid uploads and preserves pages when edits are cancelled', async ({ page }) => {
  await page.goto('/research/document-scanner/');
  await page.locator('input[type=file]').setInputFiles({ name: 'fake.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') });
  await expect(page.getByRole('alert').filter({ hasText: 'Unsupported image' })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(await photo(page));
  await page.getByRole('button', { name: 'Edit page 1', exact: true }).click();
  await expect(page.getByText('Preview updated.')).toBeVisible();
  await page.getByRole('button', { name: 'Rotate right' }).click();
  await page.getByRole('button', { name: 'Cancel edits' }).click();
  await page.getByRole('button', { name: 'Edit page 1', exact: true }).click();
  await expect.poll(() => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.height])).toEqual([400, 600]);
});

test('camera is opt-in, requests no audio, captures a page, and stops the stream', async ({ page }) => {
  await mockCamera(page);
  await page.goto('/research/document-scanner/');
  expect((await cameraState(page)).requests).toBe(0);
  await page.getByRole('button', { name: 'Open camera' }).click();
  await expect(page.getByRole('button', { name: 'Take photo' })).toBeEnabled();
  expect((await cameraState(page)).audio).toBe(false);
  await page.getByRole('button', { name: 'Take photo' }).click();
  await expect(page.getByRole('heading', { name: 'Pages (1 / 20)' })).toBeVisible();
  expect((await cameraState(page)).stops).toBe(1);
  await expect(page.locator('video')).toHaveCount(0);
});

test('denied camera permission keeps photo uploads available', async ({ page }) => {
  await mockCamera(page, 'deny');
  await page.goto('/research/document-scanner/');
  await page.getByRole('button', { name: 'Open camera' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'permission was not granted' })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(await photo(page));
  await expect(page.getByRole('heading', { name: 'Pages (1 / 20)' })).toBeVisible();
});

test('closing a pending permission request stops a stream that arrives later', async ({ page }) => {
  await mockCamera(page, 'pending');
  await page.goto('/research/document-scanner/');
  await page.getByRole('button', { name: 'Open camera' }).click();
  await expect.poll(async () => (await cameraState(page)).requests).toBe(1);
  await page.getByRole('button', { name: 'Close camera' }).click();
  await page.evaluate(() => (window as unknown as { __scannerCamera: { grant: () => void } }).__scannerCamera.grant());
  await expect.poll(async () => (await cameraState(page)).stops).toBe(1);
  await expect(page.locator('video')).toHaveCount(0);
});

test('camera stops when hidden and when navigating away from the scanner', async ({ page }) => {
  await mockCamera(page);
  await page.goto('/research/document-scanner/');
  await page.getByRole('button', { name: 'Open camera' }).click();
  await expect(page.getByRole('button', { name: 'Take photo' })).toBeEnabled();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await cameraState(page)).stops).toBe(1);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { value: false, configurable: true }));
  await page.getByRole('button', { name: 'Open camera' }).click();
  await expect(page.getByRole('button', { name: 'Take photo' })).toBeEnabled();
  await page.getByRole('link', { name: /Research & Academic Tools/ }).click();
  await expect(page).toHaveURL(/\/research\/$/);
  expect((await cameraState(page)).stops).toBe(2);
});

test('scanner fits a phone viewport and supports touch-sized editing controls', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/research/document-scanner/');
  await page.locator('input[type=file]').setInputFiles(await photo(page));
  await page.getByRole('button', { name: 'Edit page 1', exact: true }).click();
  await expect(page.getByText('Preview updated.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const crop = await page.getByRole('button', { name: 'top left crop corner' }).boundingBox();
  expect(crop!.height).toBeGreaterThanOrEqual(44);
  const save = await page.getByRole('button', { name: 'Save page' }).boundingBox();
  expect(save!.height).toBeGreaterThanOrEqual(44);
});

async function generatePdf(page: Page) {
  await page.locator('input[type=file]').setInputFiles(await photo(page));
  await page.getByRole('button', { name: 'Create scanned PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
}

async function downloadedPdf(page: Page) {
  const event = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF', exact: true }).click();
  const download = await event;
  return { download, pdf: await PDFDocument.load(await fs.readFile((await download.path())!)) };
}

async function mockSharing(page: Page, mode: 'ok' | 'cancel' | 'error' | 'unsupported' | 'missing' | 'throws') {
  await page.addInitScript((mode) => {
    const state = { mode, calls: 0, name: '', type: '', bytes: [] as number[], active: false };
    Object.defineProperty(window, '__scanShare', { value: state });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: mode === 'missing' ? undefined : (data: ShareData) => {
      if (state.mode === 'throws') throw new DOMException('Blocked', 'NotAllowedError');
      return state.mode !== 'unsupported' && !!data.files && data.files.length === 1 && data.files[0] instanceof File && data.files[0].type === 'application/pdf';
    } });
    Object.defineProperty(navigator, 'share', { configurable: true, value: mode === 'missing' ? undefined : async (data: ShareData) => {
      state.calls++;
      state.active = navigator.userActivation.isActive;
      const file = data.files![0];
      state.name = file.name; state.type = file.type;
      state.bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
      if (state.mode === 'cancel') throw new DOMException('Canceled', 'AbortError');
      if (state.mode === 'error') throw new DOMException('Unavailable', 'NotAllowedError');
    } });
  }, mode);
}

test('camera adds successive pages through Add another page without losing the document', async ({ page }) => {
  await mockCamera(page);
  await page.goto('/research/document-scanner/');
  for (let index = 1; index <= 2; index++) {
    if (index > 1) await page.getByRole('button', { name: 'Add another page', exact: true }).click();
    await page.getByRole('button', { name: 'Open camera', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Take photo', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Take photo', exact: true }).click();
    await expect(page.getByRole('heading', { name: `Pages (${index} / 20)` })).toBeVisible();
  }
  expect((await cameraState(page)).requests).toBe(2);
  expect((await cameraState(page)).stops).toBe(2);
  await page.getByRole('button', { name: 'Create scanned PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  const { pdf, download } = await downloadedPdf(page);
  expect(pdf.getPageCount()).toBe(2);
  expect(download.suggestedFilename()).toBe('devbox-scan.pdf');
  expect(pdf.getPages().every((item) => item.getHeight() > item.getWidth())).toBe(true);
});

test('gallery retakes replace one page and failed or cancelled replacements keep originals', async ({ page }) => {
  await page.goto('/research/document-scanner/');
  const original = await photo(page);
  const gallery = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose photos', exact: true }).click();
  await (await gallery).setFiles([original, { ...original, name: 'second.png' }]);
  await page.getByRole('button', { name: 'Retake page 1', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('bad') });
  await expect(page.getByRole('alert').filter({ hasText: 'Unsupported image' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pages (2 / 20)' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to pages' }).click();
  await page.getByRole('button', { name: 'Retake page 1', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles(await photo(page, 800, 400));
  await expect(page.getByText('Page replaced. Your other pages are unchanged.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pages (2 / 20)' })).toBeVisible();
  await page.getByText('PDF options', { exact: true }).click();
  await page.getByLabel('PDF page size').selectOption('image');
  await page.getByRole('button', { name: 'Create scanned PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  const { pdf } = await downloadedPdf(page);
  expect(pdf.getPages().map((item) => [item.getWidth(), item.getHeight()])).toEqual([[600, 300], [300, 450]]);
});

test('desktop dragging moves pages without swapping intervening order in the PDF', async ({ page }) => {
  await page.goto('/research/document-scanner/');
  await page.locator('input[type=file]').setInputFiles([await photo(page), await photo(page, 800, 400), await photo(page, 100, 200)]);
  await expect(page.getByRole('heading', { name: 'Pages (3 / 20)' })).toBeVisible();
  const list = page.getByRole('list', { name: 'Scanned pages in PDF order' });
  await list.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const source = (await page.getByRole('button', { name: 'Drag page 1 to reorder' }).boundingBox())!;
  const target = (await list.locator('li').nth(2).boundingBox())!;
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.move(target.x + target.width / 2 + 2, target.y + target.height / 2 + 2);
  await page.mouse.up();
  await expect.poll(() => list.locator('li').evaluateAll((items) => items.map((item) => item.getAttribute('data-scan-id')))).toEqual(['2', '3', '1']);
  await page.getByText('PDF options', { exact: true }).click();
  await page.getByLabel('PDF page size').selectOption('image');
  await page.getByRole('button', { name: 'Create scanned PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  expect((await downloadedPdf(page)).pdf.getPages().map((item) => item.getWidth())).toEqual([600, 75, 300]);
});

test('Share PDF passes a real ordered PDF file within the click gesture and allows sharing again', async ({ page }) => {
  await mockSharing(page, 'ok');
  await page.goto('/research/document-scanner/');
  await page.locator('input[type=file]').setInputFiles([await photo(page), await photo(page, 800, 400)]);
  await page.getByRole('button', { name: 'Move page 2 up' }).click();
  await page.getByText('PDF options', { exact: true }).click();
  await page.getByLabel('PDF page size').selectOption('image');
  await page.getByLabel('File name').fill('mail-notes.pdf');
  await page.getByRole('button', { name: 'Create scanned PDF' }).click();
  await expect(page.getByText('To email this PDF, tap Share PDF and choose Mail or Gmail.')).toBeVisible();
  await page.getByRole('button', { name: 'Share PDF', exact: true }).click();
  await expect(page.getByText('Share sheet closed. Your PDF is still available below.')).toBeVisible();
  const data = await page.evaluate(() => (window as unknown as { __scanShare: { name: string; type: string; bytes: number[]; calls: number; active: boolean } }).__scanShare);
  expect(data.name).toBe('mail-notes.pdf'); expect(data.type).toBe('application/pdf'); expect(data.active).toBe(true);
  const pdf = await PDFDocument.load(new Uint8Array(data.bytes));
  expect(pdf.getPages().map((item) => item.getWidth())).toEqual([600, 300]);
  const imageWidths = pdf.getPages().map((item) => {
    const images = item.node.Resources()!.lookup(PDFName.of('XObject'), PDFDict);
    const image = images.lookup(images.keys()[0]);
    if (!(image instanceof PDFRawStream)) throw new Error('Expected an embedded page image.');
    expect(image.dict.get(PDFName.of('Subtype'))!.toString()).toBe('/Image');
    expect(Array.from(image.getContents().slice(0, 3))).toEqual([255, 216, 255]);
    return Number(image.dict.get(PDFName.of('Width'))!.toString());
  });
  expect(imageWidths).toEqual([800, 400]);
  await page.getByRole('button', { name: 'Share PDF', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __scanShare: { calls: number } }).__scanShare.calls)).toBe(2);
  await expect(page.getByRole('heading', { name: 'Pages (2 / 20)' })).toBeVisible();
});

test('cancelled sharing keeps the PDF and real sharing failures give a download fallback', async ({ page }) => {
  await mockSharing(page, 'cancel');
  await page.goto('/research/document-scanner/'); await generatePdf(page);
  await page.getByRole('button', { name: 'Share PDF', exact: true }).click();
  await expect(page.getByText('Sharing canceled. Your PDF is still ready.')).toBeVisible();
  await page.evaluate(() => { (window as unknown as { __scanShare: { mode: string } }).__scanShare.mode = 'error'; });
  await page.getByRole('button', { name: 'Share PDF', exact: true }).click();
  await expect(page.getByText('Could not open file sharing. Try again, or download the PDF and attach it manually.')).toBeVisible();
  const { pdf } = await downloadedPdf(page);
  expect(pdf.getPageCount()).toBe(1);
  await expect(page).toHaveURL(/\/research\/document-scanner\/$/);
  await expect(page.getByText(/Download requested\. Check your browser downloads/)).toBeVisible();
});

for (const mode of ['unsupported', 'missing', 'throws'] as const) {
  test(`file sharing fallback handles ${mode} browser capability`, async ({ page }) => {
    await mockSharing(page, mode);
    await page.goto('/research/document-scanner/'); await generatePdf(page);
    await expect(page.getByText(/File sharing is unavailable in this browser/)).toBeVisible();
    await page.getByRole('button', { name: 'Share PDF', exact: true }).click();
    await expect(page.getByText('File sharing is unavailable here. Download the PDF, then attach it in your email app.')).toBeVisible();
    expect((await downloadedPdf(page)).pdf.getPageCount()).toBe(1);
  });
}

test('keyboard navigation can import, preview, cancel, move, and remove pages', async ({ page }) => {
  await page.goto('/research/document-scanner/');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose photos', exact: true }).focus();
  await page.keyboard.press('Enter');
  await (await chooser).setFiles([await photo(page), await photo(page)]);
  await expect(page.getByRole('button', { name: 'Add another page', exact: true })).toBeFocused();
  const edit = page.getByRole('button', { name: 'Edit page 1', exact: true });
  await edit.focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Edit page 1', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Cancel edits' }).focus(); await page.keyboard.press('Enter');
  await expect(edit).toBeFocused();
  await page.getByRole('button', { name: 'Move page 2 up' }).focus(); await page.keyboard.press('Enter');
  await expect(page.getByText('Page 2 moved to position 1.')).toBeVisible();
  await page.getByRole('button', { name: 'Remove page 1' }).focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Pages (1 / 20)' })).toBeVisible();
});

for (const width of [320, 390, 430]) {
  test(`camera, thumbnail review, and delivery fit a ${width}px phone`, async ({ page }) => {
    await mockCamera(page); await mockSharing(page, 'unsupported');
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/research/document-scanner/');
    await page.getByRole('button', { name: 'Open camera', exact: true }).click();
    const shutter = page.getByRole('button', { name: 'Take photo', exact: true });
    await expect(shutter).toBeEnabled();
    await expect(shutter).toBeInViewport({ ratio: 1 });
    expect((await shutter.boundingBox())!.width).toBeGreaterThanOrEqual(72);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shutter.click();
    await expect(page.getByRole('heading', { name: 'Pages (1 / 20)' })).toBeVisible();
    await page.getByRole('button', { name: 'Create scanned PDF' }).click();
    await expect(page.getByRole('button', { name: 'Share PDF', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your PDF is ready', exact: true })).toBeFocused();
    await expect(page.getByRole('button', { name: 'Share PDF', exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('dragged crop corners match the rotated PDF and stay inside the photo', async ({ page }) => {
  await page.goto('/research/document-scanner/');
  await page.locator('input[type=file]').setInputFiles(await photo(page));
  await page.getByRole('button', { name: 'Edit page 1', exact: true }).click();
  await expect(page.getByText('Preview updated.')).toBeVisible();
  const image = (await page.locator('canvas').boundingBox())!;
  const corner = (await page.getByRole('button', { name: 'top left crop corner' }).boundingBox())!;
  const x = corner.x + corner.width / 2, y = corner.y + corner.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + image.width * 0.25, y + image.height * 0.2, { steps: 8 }); await page.mouse.up();
  await expect(page.getByText('Selected area: 75% width by 80% height.')).toHaveCount(1);
  await page.getByRole('button', { name: 'Rotate right' }).click();
  await expect(page.getByText('Preview updated.')).toBeVisible();
  await expect(page.getByText('Selected area: 80% width by 75% height.')).toHaveCount(1);
  await page.getByRole('button', { name: 'Save page' }).click();
  await page.getByText('PDF options', { exact: true }).click();
  await page.getByLabel('PDF page size').selectOption('image');
  await page.getByRole('button', { name: 'Create scanned PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  const pdfPage = (await downloadedPdf(page)).pdf.getPages()[0];
  expect(Math.abs(pdfPage.getWidth() - 360)).toBeLessThanOrEqual(2);
  expect(Math.abs(pdfPage.getHeight() - 225)).toBeLessThanOrEqual(2);
});

test('clear pages requires confirmation and cancel or Escape preserves the PDF', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/research/document-scanner/'); await generatePdf(page);
  const download = page.getByRole('link', { name: 'Download PDF', exact: true });
  const originalUrl = await download.getAttribute('href');
  const clear = page.getByRole('button', { name: 'Clear all pages', exact: true });
  await clear.click();
  const dialog = page.getByRole('dialog', { name: 'Clear all pages?' });
  await expect(dialog).toBeVisible();
  const bounds = (await dialog.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0); expect(bounds.width).toBeLessThanOrEqual(375);
  await expect(dialog.getByRole('button', { name: 'No, keep pages' })).toBeFocused();
  await dialog.getByRole('button', { name: 'No, keep pages' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(download).toHaveAttribute('href', originalUrl!);
  await clear.click(); await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pages (1 / 20)' })).toBeVisible();
  await clear.click(); await dialog.getByRole('button', { name: 'Yes, clear pages' }).click();
  await expect(dialog).toHaveCount(0); await expect(download).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open camera', exact: true })).toBeVisible();
});

test('Add another page brings both choices into view after a long document', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/research/document-scanner/');
  const image = await photo(page);
  await page.locator('input[type=file]').setInputFiles(Array.from({ length: 6 }, (_, index) => ({ ...image, name: `page-${index}.png` })));
  await expect(page.getByRole('heading', { name: 'Pages (6 / 20)' })).toBeVisible();
  await page.getByRole('button', { name: 'Add another page', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Add pages', exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Open camera', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Choose photos', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('heading', { name: 'Pages (6 / 20)' })).toBeVisible();
});

test.describe('touch crop controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });
  test('touch dragging crops a photo without scrolling the page', async ({ page }) => {
    await page.goto('/research/document-scanner/');
    await page.locator('input[type=file]').setInputFiles(await photo(page));
    await page.getByRole('button', { name: 'Edit page 1', exact: true }).click();
    await expect(page.getByText('Preview updated.')).toBeVisible();
    const handle = page.getByRole('button', { name: 'top left crop corner' });
    await handle.scrollIntoViewIfNeeded();
    const bounds = (await handle.boundingBox())!;
    const before = await page.evaluate(() => window.scrollY);
    const session = await page.context().newCDPSession(page);
    const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 20, y: y + 25 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expect(page.getByText('Selected area: 100% width by 100% height.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Save page' }).click();
    await page.getByText('PDF options', { exact: true }).click();
    await page.getByLabel('PDF page size').selectOption('image');
    await page.getByRole('button', { name: 'Create scanned PDF' }).click();
    await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
    const result = (await downloadedPdf(page)).pdf.getPages()[0];
    expect(result.getWidth()).toBeLessThan(300); expect(result.getHeight()).toBeLessThan(450);
  });
});
