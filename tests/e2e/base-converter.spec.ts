import { expect, test, type Page } from '@playwright/test';

test.setTimeout(60_000);

const route = '/engineering/base-converter/';
const storageKey = 'devbox-base-converter';
const labels = {
  dec: 'Decimal (Base 10)', hex: 'Hexadecimal (Base 16)',
  bin: 'Binary (Base 2)', oct: 'Octal (Base 8)',
};
const exact = { dec: '9007199254740993', hex: '20000000000001', bin: '1' + '0'.repeat(52) + '1', oct: '400000000000000001' };

async function expectValues(page: Page, values: Record<keyof typeof labels, string>) {
  for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
    await expect(page.getByLabel(labels[key], { exact: true })).toHaveValue(values[key]);
  }
}

for (const width of [375, 1440]) {
  test(`exact conversions, clipboard and reload work at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { (window as unknown as { copiedText: string }).copiedText = text; },
    } }));
    await page.goto(route);
    for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
      await page.getByLabel(labels[key], { exact: true }).fill(exact[key]);
      await expectValues(page, exact);
    }
    await page.getByRole('button', { name: 'Copy hexadecimal', exact: true }).click();
    expect(await page.evaluate(() => (window as unknown as { copiedText: string }).copiedText)).toBe(exact.hex);
    await expect(page.getByRole('status').filter({ hasText: 'Copied.' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`base-converter-${width}.png`), fullPage: true });

    // The old implementation produced Infinity here. Verify actual DOM values,
    // persistence and clipboard data rather than just a helper's return value.
    const large = '9'.repeat(400);
    await page.getByLabel(labels.dec, { exact: true }).fill(large);
    await expect(page.getByLabel(labels.dec, { exact: true })).toHaveValue(large);
    const hex = await page.getByLabel(labels.hex, { exact: true }).inputValue();
    expect(hex).toMatch(/^[A-F0-9]+$/);
    expect(hex.length).toBeGreaterThan(300);
    await page.getByRole('button', { name: 'Copy decimal', exact: true }).click();
    expect(await page.evaluate(() => (window as unknown as { copiedText: string }).copiedText)).toBe(large);
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.dec, storageKey)).toBe(large);
    await page.reload();
    await expect(page.getByLabel(labels.dec, { exact: true })).toHaveValue(large);
    await expect(page.getByLabel(labels.hex, { exact: true })).toHaveValue(hex);
    await page.getByLabel(labels.hex, { exact: true }).fill(hex);
    await expect(page.getByLabel(labels.dec, { exact: true })).toHaveValue(large);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('#base-conversion-error')).toHaveCount(0);
  });
}

test('ordinary values, negative keyboard entry, whitespace and reset remain usable', async ({ page }) => {
  await page.goto(route);
  const decimal = page.getByLabel(labels.dec, { exact: true });
  await expect(decimal).toBeEnabled();
  await decimal.pressSequentially('-42');
  await expectValues(page, { dec: '-42', hex: '-2A', bin: '-101010', oct: '-52' });
  await page.reload();
  await expect(decimal).toHaveValue('-42');
  await page.getByLabel(labels.oct, { exact: true }).fill('-52');
  await expect(decimal).toHaveValue('-42');
  await page.getByLabel(labels.bin, { exact: true }).fill('-101010');
  await expect(decimal).toHaveValue('-42');
  await page.getByLabel(labels.hex, { exact: true }).fill(' -00ff ');
  await expect(decimal).toHaveValue('-255');
  await decimal.fill(' 00 255 ');
  await expectValues(page, { dec: '255', hex: 'FF', bin: '11111111', oct: '377' });
  await decimal.fill('-0');
  await expectValues(page, { dec: '0', hex: '0', bin: '0', oct: '0' });
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await expectValues(page, { dec: '', hex: '', bin: '', oct: '' });
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.dec, storageKey)).toBe('');
  await page.reload();
  await expect(decimal).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Clear all', exact: true })).toBeDisabled();
});

test('invalid input has field-specific feedback, clears stale outputs and cannot be copied or saved', async ({ page }) => {
  await page.goto(route);
  await page.getByLabel(labels.dec, { exact: true }).fill('42');
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.dec, storageKey)).toBe('42');
  const saved = await page.evaluate((key) => localStorage.getItem(key), storageKey);
  for (const [base, invalid] of [
    ['dec', '12x'], ['dec', '1.5'], ['dec', '1e3'], ['dec', 'NaN'], ['dec', 'Infinity'],
    ['hex', 'GG'], ['bin', '102'], ['oct', '78'], ['dec', '-'],
  ] as const) {
    await page.getByLabel(labels[base], { exact: true }).fill(invalid);
    await expect(page.locator('#base-conversion-error')).toBeVisible();
    for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
      const field = page.getByLabel(labels[key], { exact: true });
      await expect(field).toHaveValue(key === base ? invalid : '');
      await expect(field).toHaveAttribute('aria-invalid', String(key === base));
      if (key === base) await expect(field).toHaveAccessibleDescription(/Use only/);
    }
    for (const name of ['decimal', 'hexadecimal', 'binary', 'octal']) {
      await expect(page.getByRole('button', { name: `Copy ${name}`, exact: true })).toBeDisabled();
    }
    expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe(saved);
  }
  await page.getByLabel(labels.dec, { exact: true }).fill(' \t ');
  await expectValues(page, { dec: '', hex: '', bin: '', oct: '' });
  await expect(page.locator('#base-conversion-error')).toHaveCount(0);
  await page.getByLabel(labels.hex, { exact: true }).fill('FF');
  await expect(page.getByLabel(labels.dec, { exact: true })).toHaveValue('255');
});

test('size limits reject excessive input and accept the largest supported magnitude', async ({ page }) => {
  await page.goto(route);
  const binary = page.getByLabel(labels.bin, { exact: true });
  await binary.fill('1'.repeat(4096));
  await expect(page.getByLabel(labels.hex, { exact: true })).toHaveValue('F'.repeat(1024));
  await page.getByLabel(labels.hex, { exact: true }).fill('1' + '0'.repeat(1024));
  await expect(page.locator('#base-conversion-error')).toHaveText(/4,096-bit limit/);
  await expect(binary).toHaveValue('');
  await page.getByLabel(labels.dec, { exact: true }).fill('0'.repeat(4097));
  await expect(page.locator('#base-conversion-error')).toHaveText(/4,096 digits/);
  await page.getByLabel(labels.dec, { exact: true }).fill(' '.repeat(8193));
  await expect(page.locator('#base-conversion-error')).toHaveText(/8,192 characters/);
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await expect(page.locator('#base-conversion-error')).toHaveCount(0);
  await expectValues(page, { dec: '', hex: '', bin: '', oct: '' });
});

test('compatible saved values restore without initialization writes', async ({ page }) => {
  const legacy = { dec: '00255', hex: 'ff', bin: '11111111', oct: '0377' };
  await page.addInitScript(({ key, legacy }) => localStorage.setItem(key, JSON.stringify(legacy)), { key: storageKey, legacy });
  await page.goto(route);
  await expectValues(page, { dec: '255', hex: 'FF', bin: '11111111', oct: '377' });
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey)).toEqual(legacy);
});

for (const [name, raw] of [
  ['malformed JSON', '{broken'],
  ['wrong field types', '{"dec":{},"hex":"","bin":"","oct":""}'],
  ['rounded inconsistency', JSON.stringify({ ...exact, dec: '9007199254740992' })],
  ['old overflow', JSON.stringify({ dec: 'Infinity', hex: 'INFINITY', bin: 'Infinity', oct: 'Infinity' })],
  ['oversized values', JSON.stringify({ ...exact, dec: '0'.repeat(4097) })],
]) {
  test(`corrupted storage (${name}) is preserved until a valid edit`, async ({ page }) => {
    await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key: storageKey, raw });
    await page.goto(route);
    await expectValues(page, { dec: '', hex: '', bin: '', oct: '' });
    await expect(page.getByRole('status').filter({ hasText: /Saved values were invalid/ })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe(raw);
    await page.getByLabel(labels.hex, { exact: true }).fill('FF');
    await expect(page.getByLabel(labels.dec, { exact: true })).toHaveValue('255');
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.dec, storageKey)).toBe('255');
  });
}
