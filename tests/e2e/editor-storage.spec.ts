import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type * as Monaco from 'monaco-editor';

test.setTimeout(60_000);

const editorRoute = '/engineering/json-markdown/';
const draftKey = 'devbox-json-md-draft';
const source = '{"a":"1","b":"true","text":"a|b","nested":[null,{},false],"empty":""}';

// Real Monaco, served from installed files. No CDN/network availability is needed.
test.beforeEach(async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/monaco-editor@*/min/**', async (route) => {
    const suffix = decodeURIComponent(new URL(route.request().url()).pathname.split('/min/')[1]);
    const root = path.resolve('node_modules/monaco-editor/min');
    const asset = path.resolve(root, suffix);
    if (!asset.startsWith(root + path.sep)) return route.abort();
    const types: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ttf': 'font/ttf' };
    await route.fulfill({ path: asset, contentType: types[path.extname(asset)] ?? 'application/octet-stream', headers: { 'access-control-allow-origin': '*' } });
  });
});

async function waitForEditor(page: Page) {
  const input = page.getByRole('textbox', { name: 'Converter input', exact: true });
  await expect(input).toBeVisible({ timeout: 20_000 });
  return input;
}

async function editInput(page: Page, text: string) {
  const input = await waitForEditor(page);
  await input.focus();
  await page.keyboard.press('ControlOrMeta+a');
  // Use Monaco's real paste command: insertText is treated as typing and may
  // auto-close quotes/brackets, unlike pasting a complete JSON document.
  await input.evaluate((element, text) => {
    const monaco = (window as unknown as { monaco: typeof Monaco }).monaco;
    const editor = monaco.editor.getEditors().find((candidate) => candidate.getDomNode()?.contains(element));
    if (!editor) throw new Error('Input editor not ready');
    editor.trigger('keyboard', 'paste', { text });
  }, text);
  await expect.poll(() => inputText(page), { timeout: 15_000 }).toBe(text);
}

async function inputText(page: Page) {
  const input = await waitForEditor(page);
  return input.evaluate((element) => {
    const monaco = (window as unknown as { monaco: typeof Monaco }).monaco;
    return monaco.editor.getEditors().find((editor) => editor.getDomNode()?.contains(element))?.getValue();
  });
}

async function expectUsableEditorSurfaces(page: Page, minimumHeight: number) {
  await waitForEditor(page);
  const editors = page.locator('.monaco-editor');
  await expect(editors).toHaveCount(2);
  for (const editor of await editors.all()) {
    // Measure Monaco's rendered surface and clipping viewport, not its model
    // or the panel, which can look large while the editor itself is only 5px.
    for (const surface of [editor, editor.locator('.overflow-guard')]) {
      await expect.poll(async () => (await surface.boundingBox())?.height ?? 0)
        .toBeGreaterThanOrEqual(minimumHeight);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function downloadText(page: Page, extension: 'json' | 'md') {
  const button = page.getByRole('button', { name: `Download .${extension}`, exact: true });
  await expect(button).toBeEnabled();
  const pending = page.waitForEvent('download');
  await button.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe(`devbox-data.${extension}`);
  return fs.readFile((await download.path())!, 'utf8');
}

test('real editor round trip preserves values and clears stale output on edits and failure', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: {
    writeText: async (text: string) => { (window as unknown as { copiedText: string }).copiedText = text; },
  } }));
  await page.goto(editorRoute);
  await editInput(page, source);
  await page.getByRole('button', { name: /Convert/ }).click();
  const markdown = await downloadText(page, 'md');
  expect(markdown).toContain(source);
  await page.getByRole('button', { name: 'Copy result', exact: true }).click();
  await expect(page.getByText('Copied.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copiedText: string }).copiedText)).toBe(markdown);
  await page.getByRole('button', { name: 'Swap Direction' }).click();
  await expect.poll(() => inputText(page)).toBe(markdown);
  await expect(page.getByRole('button', { name: 'Download .json' })).toBeDisabled();
  await page.getByRole('button', { name: /Convert/ }).click();
  expect(await downloadText(page, 'json')).toBe(source);
  await editInput(page, '| Key | Value |');
  await expect(page.getByRole('button', { name: 'Copy result' })).toBeDisabled();
  await expect(page.getByText('Copied.', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /Convert/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: /fenced json/ })).toBeVisible();
  await expect.poll(() => inputText(page)).toBe('| Key | Value |');
  await expect(page.getByRole('button', { name: 'Download .json' })).toBeDisabled();
});

test('swapping before conversion and after failure keeps the open draft', async ({ page }) => {
  await page.goto(editorRoute);
  await editInput(page, source);
  await page.getByRole('button', { name: 'Swap Direction' }).click();
  await expect.poll(() => inputText(page)).toBe(source);
  await page.getByRole('button', { name: /Convert/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: /fenced json/ })).toBeVisible();
  await expect.poll(() => inputText(page)).toBe(source);
  await page.getByRole('button', { name: 'Swap Direction' }).click();
  await editInput(page, '{bad}');
  await page.getByRole('button', { name: /Convert/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: /Invalid JSON/ })).toBeVisible();
  await expect.poll(() => inputText(page)).toBe('{bad}');
  await page.getByRole('button', { name: 'Swap Direction' }).click();
  await expect.poll(() => inputText(page)).toBe('{bad}');
  expect(JSON.parse((await page.evaluate((key) => localStorage.getItem(key), draftKey))!).input).toBe('{bad}');
});

for (const legacy of [true, false]) {
  test(`restores ${legacy ? 'legacy' : 'versioned'} saved drafts without initialization writes or hydration errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(({ legacy, source, draftKey }) => {
      if (legacy) {
        localStorage.setItem('devbox-json-md-input', source);
        localStorage.setItem('devbox-json-md-mode', 'j2m');
      } else localStorage.setItem(draftKey, JSON.stringify({ version: 1, input: source, mode: 'j2m' }));
      const original = Storage.prototype.setItem;
      (window as unknown as { draftWrites: number }).draftWrites = 0;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('devbox-json-md-')) (window as unknown as { draftWrites: number }).draftWrites++;
        original.call(this, key, value);
      };
    }, { legacy, source, draftKey });
    await page.goto(editorRoute);
    await expect.poll(() => inputText(page), { timeout: 20_000 }).toBe(source);
    expect(await page.evaluate(() => (window as unknown as { draftWrites: number }).draftWrites)).toBe(0);
    await page.getByRole('button', { name: /Convert/ }).click();
    expect(await downloadText(page, 'md')).toContain(source);
    expect(errors).toEqual([]);
  });
}

test('restores a saved Markdown direction and converts without discarding the draft', async ({ page }) => {
  await page.addInitScript(({ source }) => {
    localStorage.setItem('devbox-json-md-input', '```json\n' + source + '\n```');
    localStorage.setItem('devbox-json-md-mode', 'm2j');
  }, { source });
  await page.goto(editorRoute);
  await expect.poll(() => inputText(page), { timeout: 20_000 }).toBe('```json\n' + source + '\n```');
  await page.getByRole('button', { name: /Convert/ }).click();
  expect(await downloadText(page, 'json')).toBe(source);
});

test('clear saved draft removes only editor records, keeps text, and pauses saving', async ({ page }) => {
  await page.addInitScript(({ source, draftKey }) => {
    localStorage.setItem(draftKey, JSON.stringify({ version: 1, input: source, mode: 'j2m' }));
    localStorage.setItem('devbox-json-md-input', 'older draft');
    localStorage.setItem('devbox-json-md-mode', 'j2m');
    localStorage.setItem('unrelated-key', 'keep');
  }, { source, draftKey });
  await page.goto(editorRoute);
  await expect.poll(() => inputText(page), { timeout: 20_000 }).toBe(source);
  await page.getByRole('button', { name: 'Clear saved draft' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Saved draft cleared/ })).toBeVisible();
  await expect.poll(() => inputText(page)).toBe(source);
  expect(await page.evaluate(() => ['devbox-json-md-draft', 'devbox-json-md-input', 'devbox-json-md-mode'].map((key) => localStorage.getItem(key)))).toEqual([null, null, null]);
  expect(await page.evaluate(() => localStorage.getItem('unrelated-key'))).toBe('keep');
  await page.getByRole('button', { name: /Convert/ }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), draftKey)).toBeNull();
  await editInput(page, '{"changed":true}');
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.input, draftKey)).toBe('{"changed":true}');
});

test('edited drafts survive reload and saving resumes after clearing', async ({ page }) => {
  await page.goto(editorRoute);
  await editInput(page, source);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), draftKey))
    .toEqual({ version: 1, mode: 'j2m', input: source });

  await page.reload();
  await expect.poll(() => inputText(page), { timeout: 20_000 }).toBe(source);
  await page.getByRole('button', { name: 'Clear saved draft' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Saved draft cleared/ })).toBeVisible();
  await expect.poll(() => inputText(page)).toBe(source);
  expect(await page.evaluate((key) => localStorage.getItem(key), draftKey)).toBeNull();

  const edited = '{"afterClear":"new draft"}';
  await editInput(page, edited);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.input, draftKey)).toBe(edited);
});

test('clearing an edited draft keeps open text but prevents restoration after reload', async ({ page }) => {
  await page.goto(editorRoute);
  await editInput(page, source);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.input, draftKey)).toBe(source);

  await page.getByRole('button', { name: 'Clear saved draft' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Saved draft cleared/ })).toBeVisible();
  await expect.poll(() => inputText(page)).toBe(source);
  // Converting the still-open text must not silently save it again.
  await page.getByRole('button', { name: /Convert/ }).click();
  expect(await downloadText(page, 'md')).toContain(source);
  expect(await page.evaluate((key) => localStorage.getItem(key), draftKey)).toBeNull();

  await page.reload();
  await expect.poll(() => inputText(page), { timeout: 20_000 })
    .toBe('{\n  "projectName": "DevBox",\n  "status": "Active"\n}');
  expect(await page.evaluate(() => ['devbox-json-md-draft', 'devbox-json-md-input', 'devbox-json-md-mode'].map((key) => localStorage.getItem(key))))
    .toEqual([null, null, null]);
});

test('corrupted records and empty drafts are handled without crashing', async ({ page }) => {
  await page.addInitScript(({ draftKey }) => {
    localStorage.setItem(draftKey, '{bad record');
    localStorage.setItem('devbox-json-md-input', '');
    localStorage.setItem('devbox-json-md-mode', 'unknown');
    localStorage.setItem('devbox-base-converter', '{"dec":{}}');
  }, { draftKey });
  await page.goto(editorRoute);
  await expect.poll(() => inputText(page), { timeout: 20_000 }).toBe('');
  await expect(page.getByRole('status').filter({ hasText: /saved direction was invalid/ })).toBeVisible();
  await editInput(page, source);
  await page.getByRole('button', { name: /Convert/ }).click();
  expect(await downloadText(page, 'md')).toContain(source);
  await page.goto('/engineering/base-converter/');
  await expect(page.getByLabel('Decimal (Base 10)')).toHaveValue('');
  await expect(page.getByRole('status').filter({ hasText: /Saved values were invalid/ })).toBeVisible();
  await page.getByLabel('Hexadecimal (Base 16)').fill('FF');
  await expect(page.getByLabel('Decimal (Base 10)')).toHaveValue('255');
});

test('Base Converter restores consistent values without overwriting them on initialization', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('devbox-base-converter', JSON.stringify({ dec: '255', hex: 'FF', bin: '11111111', oct: '377' })));
  await page.goto('/engineering/base-converter/');
  await expect(page.getByLabel('Decimal (Base 10)')).toHaveValue('255');
  await expect(page.getByLabel('Hexadecimal (Base 16)')).toHaveValue('FF');
  await page.getByLabel('Binary (Base 2)').fill('1010');
  await expect(page.getByLabel('Decimal (Base 10)')).toHaveValue('10');
  await expect(page.getByLabel('Octal (Base 8)')).toHaveValue('12');
});

for (const failure of ['SecurityError', 'QuotaExceededError']) {
  test(`both tools remain usable during ${failure}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(({ failure, draftKey }) => {
      if (failure === 'QuotaExceededError') localStorage.setItem(draftKey, JSON.stringify({ version: 1, input: '{"old":true}', mode: 'j2m' }));
      if (failure === 'SecurityError') Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
      else Storage.prototype.setItem = function () { throw new DOMException('Full', 'QuotaExceededError'); };
    }, { failure, draftKey });
    await page.goto(editorRoute);
    await editInput(page, source);
    await page.getByRole('button', { name: /Convert/ }).click();
    expect(await downloadText(page, 'md')).toContain(source);
    await expect(page.getByRole('status').filter({ hasText: /could not be saved|unavailable/ })).toBeVisible();
    if (failure === 'QuotaExceededError') {
      expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.input, draftKey)).toBe('{"old":true}');
    }
    await page.goto('/engineering/base-converter/');
    await page.getByLabel('Decimal (Base 10)').fill('42');
    await expect(page.getByLabel('Hexadecimal (Base 16)')).toHaveValue('2A');
    await expect(page.getByRole('status').filter({ hasText: /could not be saved|unavailable/ })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('failed draft removal reports failure and keeps the open draft', async ({ page }) => {
  await page.addInitScript(({ source, draftKey }) => {
    localStorage.setItem(draftKey, JSON.stringify({ version: 1, input: source, mode: 'j2m' }));
    Storage.prototype.removeItem = function () { throw new DOMException('Blocked', 'SecurityError'); };
  }, { source, draftKey });
  await page.goto(editorRoute);
  await expect.poll(() => inputText(page), { timeout: 20_000 }).toBe(source);
  await page.getByRole('button', { name: 'Clear saved draft' }).click();
  await expect(page.getByRole('status').filter({ hasText: /could not be fully removed/ })).toBeVisible();
  await expect.poll(() => inputText(page)).toBe(source);
  expect(await page.evaluate((key) => localStorage.getItem(key), draftKey)).not.toBeNull();
});

for (const width of [320, 375, 768, 1024, 1440, 2560]) {
  test(`Monaco editor surfaces have usable heights at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(editorRoute);
    await expectUsableEditorSurfaces(page, width < 1024 ? 280 : 400);
    await editInput(page, source);
    await page.getByRole('button', { name: /Convert/ }).click();
    await expect(page.locator('.monaco-editor').nth(1).locator('.view-lines')).toContainText('nested');
    expect(await downloadText(page, 'md')).toContain(source);
    await expectUsableEditorSurfaces(page, width < 1024 ? 280 : 400);
  });
}

test('mobile keyboard editing, conversion and direction switching survive resizing and reload', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(editorRoute);
  await expectUsableEditorSurfaces(page, 280);
  const input = await waitForEditor(page);
  await input.scrollIntoViewIfNeeded();
  await page.locator('.monaco-editor').first().locator('.view-line').first().click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('12345');
  const renderedInput = page.locator('.monaco-editor').first().locator('.view-lines');
  await expect(renderedInput).toContainText('12345');
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.input, draftKey)).toBe('12345');
  await page.getByRole('button', { name: /Convert/ }).click();
  const output = page.locator('.monaco-editor').nth(1);
  await output.scrollIntoViewIfNeeded();
  await expect(output.locator('.view-lines')).toContainText('12345');
  const markdown = '### JSON Payload\n\n```json\n12345\n```';
  expect(await downloadText(page, 'md')).toBe(markdown);
  await page.getByRole('button', { name: 'Swap Direction' }).click();
  await expect(renderedInput).toContainText('12345');
  await page.reload();
  await expect.poll(() => inputText(page)).toBe(markdown);
  await page.getByRole('button', { name: /Convert/ }).click();
  expect(await downloadText(page, 'json')).toBe('12345');
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expectUsableEditorSurfaces(page, width < 1024 ? 280 : 400);
    await expect(page.locator('.monaco-editor').nth(1).locator('.view-lines')).toContainText('12345');
  }
});

for (const width of [375, 1440, 2560]) {
  test(`editor and Base Converter remain usable without overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(editorRoute);
    await editInput(page, source);
    await page.getByRole('button', { name: /Convert/ }).click();
    expect(await downloadText(page, 'md')).toContain(source);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.goto('/engineering/base-converter/');
    await page.getByLabel('Decimal (Base 10)').fill('42');
    await expect(page.getByLabel('Binary (Base 2)')).toHaveValue('101010');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
