import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(relativePath, globals = {}) {
  const source = fs.readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, ...globals });
  return exports;
}

const { jsonToMarkdown, markdownToJson } = load('../src/lib/json-markdown.ts');
const samples = [
  '{"a":"1","b":"true","text":"a|b"}',
  JSON.stringify({ empty: '', space: '  \t \n ', escaped: '\\"', markdown: '**bold** | `code` \\', special: '<>&', nested: { list: [null, false, 0, 'false', { k: 'v' }] } }),
  '[1,"1",true,"true",null,[],{}]',
  '{}', '[]', 'null', 'true', 'false', '""', '"  "', '123.5',
  '  {"value":90071992547409931234567890,"other":1e400,"negativeZero":-0}  ',
  '{"__proto__":{"safe":true},"constructor":"text","a":1,"a":2}',
  JSON.stringify({ fence: '```json', long: '``````', unicode: '\u263a' }),
  JSON.stringify('` '.repeat(150_000)),
];
for (const input of samples) {
  const markdown = jsonToMarkdown(input);
  assert.equal(markdownToJson(markdown), input); // exact text, not only parsed equality
  assert.deepEqual(JSON.parse(markdownToJson(markdown)), JSON.parse(input));
}
assert.deepEqual(JSON.parse(markdownToJson(jsonToMarkdown(samples[0]))), { a: '1', b: 'true', text: 'a|b' });
assert.equal(markdownToJson('```json\n{"ok":true}\n```'), '{"ok":true}');
for (const invalid of ['', ' ', '{bad}', 'undefined', '{"x":NaN}', '{"a":1,}', '[1,]']) assert.throws(() => jsonToMarkdown(invalid), /Invalid JSON/);
for (const invalid of [
  '', '| Key | Value |\n|---|---|\n| a | 1 |',
  'text\n```json\n{}\n```', '```json\n{}\n```\ntext',
  '```json\n{bad}\n```', '```json\n{}\n````',
  '```json\n{}\n```\n```json\n{}\n```', '```text\n{}\n```',
]) assert.throws(() => markdownToJson(invalid));

const data = new Map([['unrelated', 'keep']]);
let operationError = '';
const localStorage = {
  getItem(key) { if (operationError) throw new Error(operationError); return data.get(key) ?? null; },
  setItem(key, value) { if (operationError) throw new Error(operationError); data.set(key, value); },
  removeItem(key) { if (operationError) throw new Error(operationError); data.delete(key); },
};
const storage = load('../src/lib/browser-storage.ts', { window: { localStorage } });
assert.equal(storage.readLocalValue('missing').ok, true);
assert.equal(storage.readLocalValue('missing').value, null);
assert.equal(storage.writeLocalValue('draft', ''), true);
assert.equal(storage.readLocalValue('draft').value, '');
assert.equal(storage.writeLocalValue('draft', '{"ok":true}'), true);
assert.equal(storage.readLocalValue('draft').value, '{"ok":true}');
for (const failure of ['SecurityError', 'QuotaExceededError', 'Other failure']) {
  operationError = failure;
  assert.equal(storage.readLocalValue('draft').ok, false);
  assert.equal(storage.writeLocalValue('draft', 'replacement'), false);
  assert.equal(storage.removeLocalValue('draft'), false);
  assert.equal(data.get('draft'), '{"ok":true}');
}
operationError = '';
assert.equal(storage.removeLocalValue('draft'), true);
assert.equal(data.get('unrelated'), 'keep');
const blocked = load('../src/lib/browser-storage.ts', { window: { get localStorage() { throw new Error('SecurityError'); } } });
const server = load('../src/lib/browser-storage.ts');
for (const unavailable of [blocked, server]) {
  assert.equal(unavailable.readLocalValue('draft').ok, false);
  assert.equal(unavailable.writeLocalValue('draft', 'new'), false);
  assert.equal(unavailable.removeLocalValue('draft'), false);
}
console.log('Editor/storage checks passed: exact JSON round trips, unsupported Markdown, guarded storage, quota failures, and isolated deletion.');
