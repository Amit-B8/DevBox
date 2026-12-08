export type BitwiseOperation = 'AND' | 'OR' | 'XOR' | 'NOT' | 'LSHIFT' | 'RSHIFT';

export function calculateBitwise(first: string, second: string, operation: BitwiseOperation) {
  if (!first.trim() || (operation !== 'NOT' && !second.trim())) return null;
  const a = Number(first);
  const b = Number(second);
  if (!Number.isInteger(a) || a < -2147483648 || a > 2147483647) throw new Error('Value 1 must be an integer from -2,147,483,648 to 2,147,483,647.');
  const shifting = operation === 'LSHIFT' || operation === 'RSHIFT';
  if (operation !== 'NOT') {
    if (shifting && (!Number.isInteger(b) || b < 0 || b > 31)) throw new Error('Shift count must be a whole number from 0 to 31.');
    if (!shifting && (!Number.isInteger(b) || b < -2147483648 || b > 2147483647)) throw new Error('Value 2 must be an integer from -2,147,483,648 to 2,147,483,647.');
  }
  let result: number;
  switch (operation) {
    case 'AND': result = a & b; break;
    case 'OR': result = a | b; break;
    case 'XOR': result = a ^ b; break;
    case 'NOT': result = ~a; break;
    case 'LSHIFT': result = a << b; break;
    case 'RSHIFT': result = a >> b; break;
    default: throw new Error('Choose a supported bitwise operation.');
  }
  return { dec: result, bin: (result >>> 0).toString(2).padStart(32, '0'), hex: (result >>> 0).toString(16).toUpperCase().padStart(8, '0') };
}
