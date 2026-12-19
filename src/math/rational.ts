import { MathError } from './errors';

export interface Rational {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

const MAX_DIGITS = 400;
const MAX_EXACT_EXPONENT = 1000;
const MAX_DECIMAL_EXPONENT = 400;

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    [x, y] = [y, x % y];
  }
  return x;
}

export function createRational(numerator: bigint, denominator = 1n): Rational | null {
  if (denominator === 0n) throw new MathError('Division by zero', 'arithmetic');
  const sign = denominator < 0n ? -1n : 1n;
  const divisor = gcd(numerator, denominator);
  const reduced: Rational = {
    numerator: (sign * numerator) / divisor,
    denominator: (sign * denominator) / divisor,
  };
  const fits =
    reduced.numerator.toString().length <= MAX_DIGITS &&
    reduced.denominator.toString().length <= MAX_DIGITS;
  return fits ? reduced : null;
}

export function addRational(a: Rational, b: Rational): Rational | null {
  return createRational(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator);
}

export function subtractRational(a: Rational, b: Rational): Rational | null {
  return createRational(a.numerator * b.denominator - b.numerator * a.denominator, a.denominator * b.denominator);
}

export function multiplyRational(a: Rational, b: Rational): Rational | null {
  return createRational(a.numerator * b.numerator, a.denominator * b.denominator);
}

export function divideRational(a: Rational, b: Rational): Rational | null {
  return createRational(a.numerator * b.denominator, a.denominator * b.numerator);
}

export function negateRational(a: Rational): Rational | null {
  return createRational(-a.numerator, a.denominator);
}

export function powerRational(base: Rational, exponent: number): Rational | null {
  if (!Number.isInteger(exponent) || Math.abs(exponent) > MAX_EXACT_EXPONENT) return null;
  const magnitude = BigInt(Math.abs(exponent));
  const size = Math.max(base.numerator.toString().length, base.denominator.toString().length);
  if (size * Math.abs(exponent) > MAX_DIGITS) return null;
  const top = base.numerator ** magnitude;
  const bottom = base.denominator ** magnitude;
  return exponent >= 0 ? createRational(top, bottom) : createRational(bottom, top);
}

export function factorialRational(n: number): Rational | null {
  let product = 1n;
  for (let i = 2; i <= n; i++) product *= BigInt(i);
  return createRational(product);
}

export function decimalLiteralToRational(literal: string): Rational | null {
  const match = /^(\d*)(?:\.(\d*))?(?:E([+-]?\d+))?$/.exec(literal);
  if (!match) return null;
  const whole = match[1] ?? '';
  const fraction = match[2] ?? '';
  const exponent = Number(match[3] ?? '0') - fraction.length;
  if (Math.abs(exponent) > MAX_DECIMAL_EXPONENT) return null;
  const digits = BigInt(whole + fraction || '0');
  return exponent >= 0
    ? createRational(digits * 10n ** BigInt(exponent))
    : createRational(digits, 10n ** BigInt(-exponent));
}
