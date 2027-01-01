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
assert.deepEqual(ordered, [tool, other]);
assert.deepEqual(sortTools([other, tool], 'JPG to PDF'), [tool, other]);
assert.deepEqual(sortTools(ordered, ''), ordered);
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

const {
  calculateThermalHeatFlow,
  calculateRoi,
  convertSnellenToLogMAR,
  convertLogMARToSnellen,
} = load('../src/lib/calculator-validation.ts');

assert.deepEqual(calculateThermalHeatFlow('25', '100', '0.5'), {
  t1: 25,
  t2: 100,
  r: 0.5,
  deltaT: 75,
  heatFlow: 150,
});
for (const args of [
  ['', '100', '0.5'],
  ['25abc', '100', '0.5'],
  ['25', '100', '0'],
  ['25', '100', '-1'],
  ['Infinity', '0', '1'],
  ['1e308', '0', '1e-10'],
]) {
  assert.throws(() => calculateThermalHeatFlow(...args));
}

assert.deepEqual(calculateRoi('10000', '11000'), {
  initial: 10000,
  final: 11000,
  profit: 1000,
  roi: 10,
});
assert.deepEqual(calculateRoi('10000', '0'), {
  initial: 10000,
  final: 0,
  profit: -10000,
  roi: -100,
});
for (const args of [
  ['', '100'],
  ['0', '100'],
  ['-50', '100'],
  ['100abc', '200'],
  ['100', '200xyz'],
  ['100', 'Infinity'],
  ['1e-308', '1e308'],
]) {
  assert.throws(() => calculateRoi(...args));
}

assert.equal(convertSnellenToLogMAR('20/20'), 0);
assert.equal(convertSnellenToLogMAR('20/40'), 0.3);
assert.equal(convertLogMARToSnellen('0.3'), '20/40');
assert.equal(convertLogMARToSnellen('0'), '20/20');
for (const invalidSnellen of ['', '20', '20/0', '-20/40', '20/40abc', '20/Infinity']) {
  assert.equal(convertSnellenToLogMAR(invalidSnellen), null);
}
for (const invalidLogmar of ['', '0.3abc', 'Infinity', '400', '-400']) {
  assert.equal(convertLogMARToSnellen(invalidLogmar), null);
}
console.log('Calculator validation checks passed: Thermal, ROI, and Visual Acuity edge cases.');


const { calculateIolPower, calculateIvDripRate, calculateBsa } = load('../src/lib/calculator-validation.ts');
const medicalCases = [
  { calculate: calculateIolPower, valid: ['23.5', '43.5', '-0.25', '118.8'], positiveFields: [0, 1, 3] },
  { calculate: calculateIvDripRate, valid: ['500', '4', '15'], positiveFields: [0, 1, 2] },
  { calculate: calculateBsa, valid: ['170', '70'], positiveFields: [0, 1] },
];
for (const { calculate, valid, positiveFields } of medicalCases) {
  for (let index = 0; index < valid.length; index++) {
    for (const invalid of ['', '   ', 'abc', '12abc', '1,000', 'NaN', 'Infinity', '-Infinity', '1e309', '0x10', '0b10']) {
      const args = [...valid];
      args[index] = invalid;
      assert.throws(() => calculate(...args), /finite number/, `${calculate.name}: field ${index}, ${invalid}`);
    }
  }
  for (const index of positiveFields) {
    for (const invalid of ['0', '-0', '-1', '1e-999']) {
      const args = [...valid];
      args[index] = invalid;
      assert.throws(() => calculate(...args), /greater than zero/);
    }
  }
}
// Independently worked examples: 118.8 - 58.75 - 39.15 + 0.125 = 21.025 D;
// 1000 / 21.025 = 47.562... mm. Keep the existing JS/toFixed rounding.
assert.deepEqual(calculateIolPower('23.5', '43.5', '-0.25', '118.8'), { approximatePower: 21.02, focalLengthMm: 47.6 });
assert.deepEqual(calculateIolPower('24', '40', '0', '120'), { approximatePower: 24, focalLengthMm: 41.7 });
assert.equal(calculateIolPower('24', '40', '2', '120').approximatePower, 23);
assert.deepEqual(calculateIvDripRate('500', '4', '15'), { mlPerHour: 125, gttPerMinute: 31.25 });
assert.deepEqual(calculateIvDripRate('1000', '8', '60'), { mlPerHour: 125, gttPerMinute: 125 });
assert.deepEqual(calculateIvDripRate(' 1e3 ', '8', '60'), { mlPerHour: 125, gttPerMinute: 125 });
assert.equal(calculateBsa('180', '80'), 2); // sqrt(180 * 80 / 3600) = 2
assert.equal(calculateBsa('170', '70'), 1.82); // sqrt(11900 / 3600) = 1.818...
for (const args of [
  ['35', '50', '0', '100'], // negative power: formerly fabricated 10000 mm
  ['24', '40', '0', '96'], // zero power
  ['24', '40', '0', '96.001'], // power rounds to zero
  ['24', '40', '0', '1e10'], // focal length rounds to zero
  ['1e308', '40', '0', '120'], // intermediate overflow
]) assert.throws(() => calculateIolPower(...args));
for (const args of [
  ['1e308', '4', '15'], // drops overflow
  ['500', '1e308', '15'], // minutes overflow
  ['500', '1e-308', '15'], // rate overflow
  ['1e-300', '4', '15'], // positive rate rounds to zero
  ['1e-300', '4', '1e-300'], // drops underflow
]) assert.throws(() => calculateIvDripRate(...args));
for (const args of [['1e308', '70'], ['1e-300', '1e-300'], ['1e-300', '70']]) {
  assert.throws(() => calculateBsa(...args));
}
console.log('Medical checks passed: required/finite/positive inputs, decimal syntax, supported outputs, overflow, underflow, and known answers.');

await import('./test-editor-storage.mjs');
await import('./test-base-converter.mjs');
