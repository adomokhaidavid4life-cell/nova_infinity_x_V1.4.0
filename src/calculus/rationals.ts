import {
  addRational,
  createRational,
  decimalLiteralToRational,
  divideRational,
  multiplyRational,
  negateRational,
  powerRational,
  subtractRational,
  type Rational,
} from '@/math/rational';
import { CalculusError } from './errors';

const must = (value: Rational | null): Rational => {
  if (!value) throw new CalculusError('These numbers are too large to handle exactly.', 'unsupported');
  return value;
};

export const ZERO: Rational = { numerator: 0n, denominator: 1n };
export const ONE: Rational = { numerator: 1n, denominator: 1n };

export const rat = (n: number | bigint): Rational => must(createRational(BigInt(n)));
export const ratio = (n: number | bigint, d: number | bigint): Rational => must(createRational(BigInt(n), BigInt(d)));
export const radd = (a: Rational, b: Rational): Rational => must(addRational(a, b));
export const rsub = (a: Rational, b: Rational): Rational => must(subtractRational(a, b));
export const rmul = (a: Rational, b: Rational): Rational => must(multiplyRational(a, b));
export const rdiv = (a: Rational, b: Rational): Rational => must(divideRational(a, b));
export const rneg = (a: Rational): Rational => must(negateRational(a));
export const rpow = (a: Rational, n: number): Rational => must(powerRational(a, n));
export const parseDecimal = (text: string): Rational => must(decimalLiteralToRational(text));

export const isZeroR = (a: Rational): boolean => a.numerator === 0n;
export const isOneR = (a: Rational): boolean => a.numerator === 1n && a.denominator === 1n;
export const isIntegerR = (a: Rational): boolean => a.denominator === 1n;
export const toNumberR = (a: Rational): number => Number(a.numerator) / Number(a.denominator);
