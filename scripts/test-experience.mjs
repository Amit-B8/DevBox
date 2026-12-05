import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(relativePath) {
  const source = fs.readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInThisContext(`(function(exports) { ${compiled}\n})`)(exports);
  return exports;
}

const { getToolMatchScore: score, normalizeSearch } = load('../src/lib/tool-search.ts');
const tool = { id: 'jpg-to-pdf', name: 'JPG to PDF', description: 'Combine JPEG, PNG and WebP images into one PDF.', discipline: 'Research & Academic' };
assert.equal(score(tool, 'JPG to PDF'), 100);
assert.equal(score(tool, 'jpg-to-pdf'), 100);
assert.ok(score(tool, 'pdf images') > 0);
assert.ok(score(tool, 'research PNG') > 0);
assert.equal(score(tool, 'pdf mortgage'), 0);
assert.equal(score(tool, ''), 0);
assert.equal(score(tool, '!!!'), 0);
assert.equal(normalizeSearch('  PDF  /  Images '), 'pdf images');
console.log('Experience checks passed: search words, punctuation, ranking and invalid queries.');
