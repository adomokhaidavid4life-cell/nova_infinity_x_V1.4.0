import { MathError } from '@/math/errors';
import {
  addRational,
  createRational,
  decimalLiteralToRational,
  divideRational,
  multiplyRational,
  negateRational,
  subtractRational,
  type Rational,
} from '@/math/rational';

export const ZERO: Rational = { numerator: 0n, denominator: 1n };
export const ONE: Rational = { numerator: 1n, denominator: 1n };

export function must(value: Rational | null): Rational {
  if (!value) throw new MathError('These numbers grew too large to handle exactly.', 'arithmetic');
  return value;
}

export const rAdd = (a: Rational, b: Rational): Rational => must(addRational(a, b));
export const rSub = (a: Rational, b: Rational): Rational => must(subtractRational(a, b));
export const rMul = (a: Rational, b: Rational): Rational => must(multiplyRational(a, b));
export const rNeg = (a: Rational): Rational => must(negateRational(a));

export function rDiv(a: Rational, b: Rational): Rational {
  if (b.numerator === 0n) throw new MathError('Division by zero.', 'arithmetic');
  return must(divideRational(a, b));
}

export const rInt = (n: number): Rational => must(createRational(BigInt(n)));
export const isZero = (a: Rational): boolean => a.numerator === 0n;
export const isOne = (a: Rational): boolean => a.numerator === 1n && a.denominator === 1n;
export const toNumber = (a: Rational): number => Number(a.numerator) / Number(a.denominator);

const ENTRY_PATTERN = /^([+-]?)(\d+\.?\d*|\.\d+)(?:\/(\d+))?$/;

export function parseEntry(text: string): Rational {
  const match = ENTRY_PATTERN.exec(text.replace(/\s+/g, ''));
  if (!match) {
    throw new MathError(`"${text.trim()}" is not a number. Use whole numbers, decimals or fractions such as 3/4.`, 'syntax');
  }
  const [, sign = '', body = '', denominatorText] = match;
  let value = must(decimalLiteralToRational(body));
  if (denominatorText !== undefined) value = rDiv(value, must(createRational(BigInt(denominatorText))));
  return sign === '-' ? rNeg(value) : value;
}
