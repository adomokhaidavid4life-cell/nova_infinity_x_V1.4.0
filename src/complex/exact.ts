import { MathError } from '@/math/errors';
import {
  addRational,
  createRational,
  divideRational,
  multiplyRational,
  negateRational,
  subtractRational,
  type Rational,
} from '@/math/rational';

export interface GaussianRational {
  readonly re: Rational;
  readonly im: Rational;
}

function must(value: Rational | null): Rational {
  if (value === null) throw new MathError('This exact value has too many digits to write out', 'arithmetic');
  return value;
}

export function rat(numerator: bigint, denominator = 1n): Rational {
  if (denominator === 0n) throw new MathError('Division by zero', 'domain');
  return must(createRational(numerator, denominator));
}

export function rAdd(a: Rational, b: Rational): Rational {
  return must(addRational(a, b));
}

export function rSub(a: Rational, b: Rational): Rational {
  return must(subtractRational(a, b));
}

export function rMul(a: Rational, b: Rational): Rational {
  return must(multiplyRational(a, b));
}

export function rDiv(a: Rational, b: Rational): Rational {
  if (b.numerator === 0n) throw new MathError('Division by zero', 'domain');
  return must(divideRational(a, b));
}

export function rNeg(a: Rational): Rational {
  return must(negateRational(a));
}

export function rIsZero(a: Rational): boolean {
  return a.numerator === 0n;
}

export function rToNumber(a: Rational): number {
  return Number(a.numerator) / Number(a.denominator);
}

export function rSqrt(value: Rational): Rational | null {
  if (value.numerator < 0n) return null;
  const top = isqrt(value.numerator);
  const bottom = isqrt(value.denominator);
  if (top * top !== value.numerator || bottom * bottom !== value.denominator) return null;
  return rat(top, bottom);
}

function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x;
}

export function gaussian(re: Rational, im: Rational = rat(0n)): GaussianRational {
  return { re, im };
}

export const G_ZERO: GaussianRational = gaussian(rat(0n));
export const G_ONE: GaussianRational = gaussian(rat(1n));

export function gAdd(a: GaussianRational, b: GaussianRational): GaussianRational {
  return gaussian(rAdd(a.re, b.re), rAdd(a.im, b.im));
}

export function gSub(a: GaussianRational, b: GaussianRational): GaussianRational {
  return gaussian(rSub(a.re, b.re), rSub(a.im, b.im));
}

export function gMul(a: GaussianRational, b: GaussianRational): GaussianRational {
  return gaussian(
    rSub(rMul(a.re, b.re), rMul(a.im, b.im)),
    rAdd(rMul(a.re, b.im), rMul(a.im, b.re))
  );
}

export function gNeg(a: GaussianRational): GaussianRational {
  return gaussian(rNeg(a.re), rNeg(a.im));
}

export function gConj(a: GaussianRational): GaussianRational {
  return gaussian(a.re, rNeg(a.im));
}

export function gNormSquared(a: GaussianRational): Rational {
  return rAdd(rMul(a.re, a.re), rMul(a.im, a.im));
}

export function gIsZero(a: GaussianRational): boolean {
  return rIsZero(a.re) && rIsZero(a.im);
}

export function gEquals(a: GaussianRational, b: GaussianRational): boolean {
  return gIsZero(gSub(a, b));
}

export function gDiv(a: GaussianRational, b: GaussianRational): GaussianRational {
  if (gIsZero(b)) throw new MathError('Division by zero: the divisor cannot be 0', 'domain');
  const numerator = gMul(a, gConj(b));
  const scale = gNormSquared(b);
  return gaussian(rDiv(numerator.re, scale), rDiv(numerator.im, scale));
}

export function gPowInt(base: GaussianRational, exponent: number): GaussianRational {
  if (exponent < 0) {
    if (gIsZero(base)) throw new MathError('Zero cannot be raised to a negative power', 'domain');
    return gDiv(G_ONE, gPowInt(base, -exponent));
  }
  let result = G_ONE;
  let factor = base;
  let remaining = exponent;
  while (remaining > 0) {
    if (remaining % 2 === 1) result = gMul(result, factor);
    factor = gMul(factor, factor);
    remaining = Math.floor(remaining / 2);
  }
  return result;
}

export function gSqrt(a: GaussianRational): GaussianRational | null {
  const modulus = rSqrt(gNormSquared(a));
  if (modulus === null) return null;
  const half = rat(1n, 2n);
  const realPart = rSqrt(rMul(rAdd(modulus, a.re), half));
  const imagMagnitude = rSqrt(rMul(rSub(modulus, a.re), half));
  if (realPart === null || imagMagnitude === null) return null;
  const imagPart = a.im.numerator < 0n ? rNeg(imagMagnitude) : imagMagnitude;
  return gaussian(realPart, imagPart);
}

export function gEvaluatePolynomial(coefficients: readonly GaussianRational[], z: GaussianRational): GaussianRational {
  return coefficients.reduce((total, coefficient) => gAdd(gMul(total, z), coefficient), G_ZERO);
}

export function gHasStandardArgument(a: GaussianRational): boolean {
  if (rIsZero(a.re) || rIsZero(a.im)) return true;
  const magnitudeRe = a.re.numerator < 0n ? -a.re.numerator : a.re.numerator;
  const magnitudeIm = a.im.numerator < 0n ? -a.im.numerator : a.im.numerator;
  return magnitudeRe === magnitudeIm && a.re.denominator === a.im.denominator;
}
