import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const source = fs.readFileSync(new URL('../src/lib/base-converter.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const api = {};
vm.runInThisContext(`(function(exports) { ${compiled}\n})`)(api);
const { convertBaseInteger: convert, parseBaseInteger: parse, restoreBaseValues: restore, MAX_INTEGER_BITS, MAX_INPUT_DIGITS, MAX_INPUT_CHARACTERS } = api;
const bases = { dec: 10, hex: 16, bin: 2, oct: 8 };

test('ordinary signed integers convert exactly between every supported base', () => {
  for (const [key, input] of Object.entries({ dec: '255', hex: 'FF', bin: '11111111', oct: '377' })) {
    assert.deepEqual(convert(input, key), { dec: '255', hex: 'FF', bin: '11111111', oct: '377' });
  }
  assert.deepEqual(convert('101111', 'bin'), { dec: '47', hex: '2F', bin: '101111', oct: '57' });
  for (const [key, radix] of Object.entries(bases)) {
    assert.equal(convert((-42).toString(radix), key).dec, '-42');
    assert.deepEqual(convert('-000', key), { dec: '0', hex: '0', bin: '0', oct: '0' });
    assert.equal(convert('0', key).dec, '0');
  }
  assert.deepEqual(convert(' 00 42\n', 'dec'), { dec: '42', hex: '2A', bin: '101010', oct: '52' });
  assert.equal(convert(' - 00 ff ', 'hex').dec, '-255');
});

test('safe-integer boundaries and known 64-bit values remain exact', () => {
  for (const decimal of ['9007199254740990', '9007199254740991', '9007199254740992', '9007199254740993', '9007199254740994', '-9007199254740993']) {
    const result = convert(decimal, 'dec');
    assert.equal(result.dec, decimal);
    for (const key of Object.keys(bases)) assert.deepEqual(convert(result[key], key), result);
  }
  assert.equal(convert('9007199254740993', 'dec').hex, '20000000000001');
  assert.equal(convert('18446744073709551615', 'dec').hex, 'FFFFFFFFFFFFFFFF');
  assert.equal(convert('FFFFFFFFFFFFFFFF', 'hex').bin, '1'.repeat(64));
  assert.equal(convert('-9223372036854775808', 'dec').hex, '-8000000000000000');
});

test('integers beyond Number range convert without overflow', () => {
  const decimal = '9'.repeat(400);
  const result = convert(decimal, 'dec');
  assert.equal(result.dec, decimal);
  for (const key of Object.keys(bases)) assert.deepEqual(convert(result[key], key), result);
  // Independently known power of two: 2^2048 is 1 followed by 512 hex zeroes.
  const power = convert('1' + '0'.repeat(2048), 'bin');
  assert.equal(power.hex, '1' + '0'.repeat(512));
  assert.equal(power.oct, '4' + '0'.repeat(682));
  assert.ok(Object.values(result).every((value) => !/NaN|Infinity/i.test(value)));
});

test('blank inputs clear values and malformed or base-invalid inputs are rejected', () => {
  for (const key of Object.keys(bases)) {
    assert.equal(parse(' \t\n', key), null);
    assert.deepEqual(convert('', key), { dec: '', hex: '', bin: '', oct: '' });
    for (const input of ['-', '--1', '+1', '1.5', 'NaN', 'Infinity', '-Infinity', '1_000']) {
      assert.throws(() => convert(input, key));
    }
  }
  for (const [key, invalid] of Object.entries({ dec: ['1e3', '12x', '0xFF'], hex: ['FG', '0xFF'], bin: ['2', '102', '0b10'], oct: ['8', '78', '0o10'] })) {
    for (const input of invalid) assert.throws(() => convert(input, key));
  }
});

test('input and magnitude limits bound work while allowing all output round trips', () => {
  const largest = convert('1'.repeat(MAX_INTEGER_BITS), 'bin');
  assert.equal(largest.hex, 'F'.repeat(1024));
  for (const key of Object.keys(bases)) {
    assert.deepEqual(convert(largest[key], key), largest);
    assert.deepEqual(convert('-' + largest[key], key), Object.fromEntries(Object.entries(largest).map(([key, value]) => [key, '-' + value])));
  }
  assert.equal(convert('0'.repeat(MAX_INPUT_DIGITS), 'dec').dec, '0');
  assert.throws(() => convert('0'.repeat(MAX_INPUT_DIGITS + 1), 'dec'), /4,096 digits/);
  assert.throws(() => convert('1' + '0'.repeat(1024), 'hex'), /4,096-bit/);
  assert.throws(() => convert('9'.repeat(1234), 'dec'), /4,096-bit/);
  assert.throws(() => convert(' '.repeat(MAX_INPUT_CHARACTERS + 1), 'dec'), /8,192 characters/);
});

test('string-only storage preserves exact values and compatible legacy records', () => {
  for (const input of ['0', '255', '-42', '9007199254740993', '9'.repeat(400)]) {
    const values = convert(input, 'dec');
    assert.deepEqual(restore(JSON.parse(JSON.stringify(values))), values);
    assert.ok(Object.values(values).every((value) => typeof value === 'string'));
  }
  assert.deepEqual(restore({ dec: '00255', hex: 'ff', bin: '11111111', oct: '0377' }), convert('255', 'dec'));
  assert.deepEqual(restore(convert('', 'dec')), convert('', 'dec'));
});

test('corrupted, rounded, inconsistent and oversized saved values are rejected', () => {
  for (const record of [null, [], {}, { dec: 255 }, { dec: {}, hex: '', bin: '', oct: '' },
    { ...convert('255', 'dec'), bin: '' }, { ...convert('255', 'dec'), hex: 'bad!' },
    { ...convert('9007199254740992', 'dec'), dec: '9007199254740993' },
    { ...convert('0', 'dec'), dec: '0'.repeat(4097) },
    { dec: 'Infinity', hex: 'INFINITY', bin: 'Infinity', oct: 'Infinity' },
  ]) assert.throws(() => restore(record));
});
