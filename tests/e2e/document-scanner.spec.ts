import fs from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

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
  await editor.getByRole('slider', { name: 'left crop' }).fill('10');
  await editor.getByRole('button', { name: 'Rotate right' }).click();
  await editor.getByLabel('Page filter').selectOption('grayscale');
  await expect(editor.getByText('Preview updated.')).toBeVisible();
  await expect.poll(async () => editor.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
    return data[0] === data[1] && data[1] === data[2];
  })).toBe(true);
  await editor.getByRole('button', { name: 'Save page' }).click();
  await expect(editor).toHaveCount(0);
  await page.getByRole('button', { name: 'Move page 2 up' }).click();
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
  await expect(page.getByText('0°', { exact: true })).toBeVisible();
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
  const crop = await page.getByRole('slider', { name: 'top crop' }).boundingBox();
  expect(crop!.height).toBeGreaterThanOrEqual(44);
  const save = await page.getByRole('button', { name: 'Save page' }).boundingBox();
  expect(save!.height).toBeGreaterThanOrEqual(44);
});
