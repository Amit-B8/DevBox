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

const { getToolMatchScore: score, normalizeSearch, sortTools } = load('../src/lib/tool-search.ts');
const tool = { id: 'jpg-to-pdf', name: 'JPG to PDF', description: 'Combine JPEG, PNG and WebP images into one PDF.', discipline: 'Research & Academic' };
assert.equal(score(tool, 'JPG to PDF'), 100);
assert.equal(score(tool, 'jpg-to-pdf'), 100);
assert.ok(score(tool, 'pdf images') > 0);
assert.ok(score(tool, 'research PNG') > 0);
assert.equal(score(tool, 'pdf mortgage'), 0);
assert.equal(score(tool, ''), 0);
assert.equal(score(tool, '!!!'), 0);
assert.equal(normalizeSearch('  PDF  /  Images '), 'pdf images');
const other = { ...tool, id: 'a', name: 'Another PDF tool' };
const ordered = [tool, other];
assert.deepEqual(sortTools(ordered, '', true).map((item) => item.name), ['Another PDF tool', 'JPG to PDF']);
assert.deepEqual(ordered, [tool, other]);
assert.deepEqual(sortTools([other, tool], 'JPG to PDF', false), [tool, other]);
assert.deepEqual(sortTools(ordered, '', false), ordered);
console.log('Experience checks passed: search words, punctuation, ranking and invalid queries.');

const { calculateBitwise: calculate } = load('../src/lib/bitwise.ts');
assert.equal(calculate('', '4', 'AND'), null);
assert.equal(calculate('12', '', 'OR'), null);
assert.equal(calculate('12', '4', 'AND').dec, 4);
assert.equal(calculate('12', '4', 'XOR').dec, 8);
assert.equal(calculate('12', '3', 'OR').dec, 15);
assert.equal(calculate('0', '', 'NOT').bin, '1'.repeat(32));
assert.equal(calculate('0', '', 'NOT').hex, 'FFFFFFFF');
assert.equal(calculate('-8', '1', 'RSHIFT').dec, -4);
assert.equal(calculate('1', '31', 'LSHIFT').dec, -2147483648);
for (const invalid of ['1.5', 'NaN', 'Infinity', '2147483648', '-2147483649', '12x']) assert.throws(() => calculate(invalid, '1', 'AND'));
for (const invalid of ['-1', '32', '1.5', 'Infinity']) assert.throws(() => calculate('1', invalid, 'LSHIFT'));
assert.equal(calculate('2147483647', '0', 'OR').dec, 2147483647);
console.log('Bitwise checks passed: signed boundaries, blanks, shifts, output width and validation.');
