export type IntegerBase = 'dec' | 'hex' | 'bin' | 'oct';
export type BaseValues = Record<IntegerBase, string>;

// Bound both parsing work and output size. Every generated representation can
// be pasted back into any field without exceeding the input digit limit.
export const MAX_INTEGER_BITS = 4096;
export const MAX_INPUT_DIGITS = 4096;
export const MAX_INPUT_CHARACTERS = 8192;
export const emptyBaseValues: BaseValues = { dec: '', hex: '', bin: '', oct: '' };

const baseSpecs = {
  dec: { pattern: /^\d+$/, prefix: '', digits: '0–9' },
  hex: { pattern: /^[0-9a-f]+$/i, prefix: '0x', digits: '0–9 and A–F' },
  bin: { pattern: /^[01]+$/, prefix: '0b', digits: '0 and 1' },
  oct: { pattern: /^[0-7]+$/, prefix: '0o', digits: '0–7' },
};

export function parseBaseInteger(input: string, base: IntegerBase): bigint | null {
  if (input.length > MAX_INPUT_CHARACTERS) {
    throw new Error('Enter at most 8,192 characters, including whitespace.');
  }
  // Preserve the existing whitespace-insensitive input behavior.
  const text = input.replace(/\s/g, '');
  if (text === '') return null;
  const negative = text.startsWith('-');
  const digits = negative ? text.slice(1) : text;
  if (digits.length > MAX_INPUT_DIGITS) {
    throw new Error('Enter at most 4,096 digits, excluding whitespace and the minus sign.');
  }
  const spec = baseSpecs[base];
  if (!spec.pattern.test(digits)) {
    throw new Error(`Use only ${spec.digits}, with an optional leading minus sign.`);
  }
  const magnitude = BigInt(spec.prefix + digits);
  if (magnitude.toString(2).length > MAX_INTEGER_BITS) {
    throw new Error('This integer exceeds the 4,096-bit limit. Enter a smaller value.');
  }
  return negative ? -magnitude : magnitude;
}

function formatBaseInteger(value: bigint): BaseValues {
  return {
    dec: value.toString(10),
    hex: value.toString(16).toUpperCase(),
    bin: value.toString(2),
    oct: value.toString(8),
  };
}

export function convertBaseInteger(input: string, base: IntegerBase): BaseValues {
  const value = parseBaseInteger(input, base);
  return value === null ? { ...emptyBaseValues } : formatBaseInteger(value);
}

export function restoreBaseValues(value: unknown): BaseValues {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid saved values');
  }
  const record = value as Record<string, unknown>;
  const keys: IntegerBase[] = ['dec', 'hex', 'bin', 'oct'];
  if (!keys.every((key) => typeof record[key] === 'string')) {
    throw new Error('Invalid saved values');
  }
  const parsed = keys.map((key) => parseBaseInteger(record[key] as string, key));
  if (!parsed.every((number) => number === parsed[0])) {
    throw new Error('Inconsistent saved values');
  }
  return parsed[0] === null ? { ...emptyBaseValues } : formatBaseInteger(parsed[0]);
}
