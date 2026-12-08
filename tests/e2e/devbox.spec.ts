import fs from 'node:fs/promises';
import zlib from 'node:zlib';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

async function createSamplePdf(widths: number[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  for (const width of widths) {
    doc.addPage([width, 400]);
  }
  return Buffer.from(await doc.save());
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function createSamplePng(width: number, height: number): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const pixel = rowStart + 1 + x * 4;
      raw[pixel] = 40;
      raw[pixel + 1] = 160;
      raw[pixel + 2] = 220;
      raw[pixel + 3] = 255;
    }
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([signature, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

test.describe('DevBox core workflows', () => {
  test('homepage loads tool cards, filters via search, and navigates categories', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/DevBox/);
    await expect(page.getByRole('heading', { name: /Free Online Tools/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Percentage Calculator/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /PDF Splitter/i }).first()).toBeVisible();

    const search = page.locator('#tool-search');
    await search.fill('Mortgage');
    await expect(page.getByText('1 tool found')).toBeVisible();
    await expect(page.getByRole('link', { name: /Mortgage Calculator/i })).toBeVisible();

    await page.getByRole('navigation', { name: 'Tool categories and favorites filter' }).getByRole('button', { name: 'Engineering', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(page.locator('#engineering')).toBeVisible();

    await search.fill('Mortgage');
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(search).toHaveValue('');

    await page.getByRole('link', { name: /Percentage Calculator/i }).first().click();
    await expect(page).toHaveURL(/\/mathematics\/percentage-calculator\/?$/);
  });

  test('favorites persist across reloads, filter with Show favorites only, and can be removed', async ({ page }) => {
    await page.goto('/');
    const addButton = page.getByRole('button', { name: 'Add Percentage Calculator to favorites' });
    await addButton.click();

    const favoritesSection = page.locator('#favorites');
    await expect(favoritesSection).toBeVisible();
    await expect(favoritesSection.getByRole('link', { name: /Percentage Calculator/i })).toBeVisible();

    await page.reload();
    await expect(favoritesSection).toBeVisible();
    await expect(favoritesSection.getByRole('link', { name: /Percentage Calculator/i })).toBeVisible();

    const favoritesOnlyButton = page.getByRole('button', { name: /Show favorites only/i });
    await favoritesOnlyButton.click();
    await expect(favoritesOnlyButton).toHaveAttribute('aria-pressed', 'true');
    await expect(favoritesSection).toBeVisible();
    await expect(page.locator('#engineering')).toHaveCount(0);

    await favoritesOnlyButton.click();
    await expect(favoritesOnlyButton).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#engineering')).toBeVisible();

    await favoritesSection.getByRole('button', { name: 'Remove Percentage Calculator from favorites' }).click();
    await expect(favoritesSection).toHaveCount(0);
  });

  test('recently used tools start collapsed, expand on click, navigate, and clear', async ({ page }) => {
    await page.goto('/mathematics/percentage-calculator/');
    await page.getByRole('link', { name: 'All tools' }).click();
    await expect(page).toHaveURL(/\/$/);

    const toggleButton = page.getByRole('button', { name: /Recently used \(1\)/i });
    await expect(toggleButton).toBeVisible();
    await expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#recent-tools-panel')).toHaveCount(0);

    await toggleButton.click();
    await expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    const panel = page.locator('#recent-tools-panel');
    await expect(panel).toBeVisible();

    await panel.getByRole('link', { name: 'Percentage Calculator' }).click();
    await expect(page).toHaveURL(/\/mathematics\/percentage-calculator\/?$/);

    // Returning to the homepage keeps the recent tools panel collapsed by default.
    await page.getByRole('link', { name: 'All tools' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#recent-tools-panel')).toHaveCount(0);

    await toggleButton.click();
    await page.locator('#recent-tools-panel').getByRole('button', { name: 'Clear recent tools' }).click();
    await expect(page.getByText('Recent tools cleared.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Recently used/i })).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: /Recently used/i })).toHaveCount(0);
  });

  test('Ctrl+K focuses the homepage search input', async ({ page }) => {
    await page.goto('/');
    await page.locator('h1').click();
    await page.keyboard.press('Control+k');
    await expect(page.locator('#tool-search')).toBeFocused();
  });

  test('percentage calculator updates outputs across calculation modes', async ({ page }) => {
    await page.goto('/mathematics/percentage-calculator/');
    await expect(page.getByText('30', { exact: true })).toBeVisible();

    await page.getByLabel('Calculation').selectOption('ratio');
    await page.getByLabel('Part').fill('25');
    await page.getByLabel('Whole').fill('200');
    await expect(page.getByText('12.5%', { exact: true })).toBeVisible();
  });

  test('password generator updates length, regenerates, and validates character groups', async ({ page }) => {
    await page.goto('/utilities/password-generator/');
    const output = page.locator('#generated-password');
    await expect(output).not.toHaveValue('');
    const initialValue = await output.inputValue();
    expect(initialValue).toHaveLength(16);

    await page.getByRole('button', { name: '24 characters' }).click();
    await expect.poll(async () => (await output.inputValue()).length).toBe(24);

    await page.getByLabel('Uppercase (A-Z)').uncheck();
    await page.getByLabel('Lowercase (a-z)').uncheck();
    await page.getByLabel('Numbers (0-9)').uncheck();
    await page.getByLabel('Symbols (!@#$...)').uncheck();
    await expect(page.getByText('Choose at least one character type below to generate a password.')).toBeVisible();
    await expect(output).toHaveValue('');
  });

  test('PDF Combiner merges uploaded PDFs into a valid combined download', async ({ page }) => {
    const pdfOne = await createSamplePdf([200]);
    const pdfTwo = await createSamplePdf([300, 400]);

    await page.goto('/research/pdf-combiner/');
    await page.locator('input[type="file"]').setInputFiles([
      { name: 'first.pdf', mimeType: 'application/pdf', buffer: pdfOne },
      { name: 'second.pdf', mimeType: 'application/pdf', buffer: pdfTwo },
    ]);

    await expect(page.getByText('2 / 30')).toBeVisible();
    await expect(page.getByText('first.pdf')).toBeVisible();
    await expect(page.getByText('second.pdf')).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Merge & Download/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('combined-document.pdf');

    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();
    const mergedBytes = await fs.readFile(downloadedPath!);
    const mergedPdf = await PDFDocument.load(mergedBytes);
    expect(mergedPdf.getPageCount()).toBe(3);
  });

  test('PDF Splitter validates selections, extracts ordered pages, and resets cleanly', async ({ page }) => {
    const samplePdf = await createSamplePdf([150, 250, 350]);

    await page.goto('/research/pdf-splitter/');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'sample-three.pdf',
      mimeType: 'application/pdf',
      buffer: samplePdf,
    });

    await expect(page.getByText('sample-three.pdf')).toBeVisible();
    await expect(page.getByText(/3 pages/)).toBeVisible();

    const pageInput = page.getByLabel('Pages to extract');
    await pageInput.fill('99');
    await page.getByRole('button', { name: 'Extract selected pages' }).click();
    await expect(page.locator('#pdf-split-error')).toContainText('between 1 and 3');

    await pageInput.fill('3,1');
    await page.getByRole('button', { name: 'Extract selected pages' }).click();

    const downloadLink = page.getByRole('link', { name: /Download sample-three-extracted\.pdf/i });
    await expect(downloadLink).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await downloadLink.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('sample-three-extracted.pdf');

    const extractedBytes = await fs.readFile((await download.path())!);
    const extractedPdf = await PDFDocument.load(extractedBytes);
    expect(extractedPdf.getPages().map((p) => p.getWidth())).toEqual([350, 150]);

    await page.getByRole('button', { name: 'Clear PDF' }).click();
    await expect(page.getByText('sample-three.pdf')).toHaveCount(0);
    await expect(downloadLink).toHaveCount(0);
  });

  test('Image Converter converts PNG to JPEG, validates output bytes, and resets', async ({ page }) => {
    const pngBuffer = createSamplePng(40, 20);

    await page.goto('/utilities/image-converter/');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: pngBuffer,
    });

    await expect(page.getByText(/40 × 20 px/)).toBeVisible();
    await page.getByLabel('Output format').selectOption('image/jpeg');
    await page.getByRole('button', { name: 'Convert image' }).click();

    const downloadLink = page.getByRole('link', { name: /Download image/i });
    await expect(downloadLink).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await downloadLink.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('sample-converted.jpg');

    const outputBytes = await fs.readFile((await download.path())!);
    expect(outputBytes[0]).toBe(0xff);
    expect(outputBytes[1]).toBe(0xd8);
    expect(outputBytes[2]).toBe(0xff);

    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByText('sample.png')).toHaveCount(0);
    await expect(downloadLink).toHaveCount(0);
  });

  test('desktop and mobile layouts keep sticky controls usable without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    await page.evaluate(() => window.scrollTo(0, 900));

    // Headline scrolls away while the search & filter bar remains sticky at top.
    const headlineRect = await page.locator('h1').boundingBox();
    expect(headlineRect).not.toBeNull();
    expect(headlineRect!.y + headlineRect!.height).toBeLessThanOrEqual(0);

    const stickyBar = page.getByTestId('sticky-controls');
    await expect(stickyBar).toBeVisible();
    const stickyMetrics = await stickyBar.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { position: getComputedStyle(el).position, top: rect.top, height: rect.height };
    });
    expect(stickyMetrics.position).toBe('sticky');
    expect(stickyMetrics.top).toBeLessThanOrEqual(1);
    expect(stickyMetrics.height).toBeLessThan(120);

    // Search, favorites toggle, and category filter all work while scrolled down.
    const search = page.locator('#tool-search');
    await search.fill('Mortgage');
    await expect(page.getByText('1 tool found')).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();

    const favoritesOnlyButton = page.getByRole('button', { name: /Show favorites only/i });
    await favoritesOnlyButton.click();
    await expect(favoritesOnlyButton).toHaveAttribute('aria-pressed', 'true');
    await favoritesOnlyButton.click();
    await expect(favoritesOnlyButton).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('navigation', { name: 'Tool categories and favorites filter' }).getByRole('button', { name: 'Engineering', exact: true }).click();
    await expect(page.locator('#engineering')).toBeVisible();

    await page.setViewportSize({ width: 375, height: 812 });

    for (const route of [
      '/',
      '/research/pdf-splitter/',
      '/utilities/image-converter/',
      '/utilities/data-anonymizer/',
      '/finance/mortgage-calculator/',
    ]) {
      await page.goto(route);
      await expect(page.locator('h1')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow, `Unexpected horizontal overflow on ${route}`).toBe(false);
    }

    // Verify sticky controls stay compact on 375px mobile even while scrolled.
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 600));
    const mobileStickyRect = await page.getByTestId('sticky-controls').boundingBox();
    expect(mobileStickyRect).not.toBeNull();
    expect(mobileStickyRect!.y).toBeLessThanOrEqual(1);
    expect(mobileStickyRect!.height).toBeLessThan(130);
  });
});
