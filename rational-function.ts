import { type Expr } from './expr';
import { exactRational, addPoly, mulPoly, toPolynomial, type Polynomial } from './simplify';
import { isZeroR, ONE, ZERO, radd, rdiv, rmul, rneg } from './rationals';
import type { Rational } from '@/math/rational';

export interface RationalFunction {
  readonly num: Polynomial;
  readonly den: Polynomial;
}

const MAX_RATIONAL_POWER = 8;

const isZeroPoly = (p: Polynomial): boolean => p.every(isZeroR);

const negate = (p: Polynomial): Polynomial => p.map(rneg);

function powPoly(p: Polynomial, k: number): Polynomial {
  let result: Polynomial = [ONE];
  for (let i = 0; i < k; i++) result = mulPoly(result, p);
  return result;
}

export function rationalForm(e: Expr): RationalFunction | null {
  const poly = toPolynomial(e);
  if (poly) return { num: poly, den: [ONE] };
  switch (e.kind) {
    case 'neg': {
      const inner = rationalForm(e.arg);
      return inner && { num: negate(inner.num), den: inner.den };
    }
    case 'bin':
      return binaryForm(e);
    default:
      return null;
  }
}

function binaryForm(e: Extract<Expr, { kind: 'bin' }>): RationalFunction | null {
  const a = rationalForm(e.left);
  if (e.op === '^') {
    const exponent = exactRational(e.right);
    if (!a || !exponent || exponent.denominator !== 1n) return null;
    const k = Number(exponent.numerator);
    if (Math.abs(k) > MAX_RATIONAL_POWER) return null;
    const powered = { num: powPoly(a.num, Math.abs(k)), den: powPoly(a.den, Math.abs(k)) };
    if (k >= 0) return powered;
    if (isZeroPoly(a.num)) return null;
    return { num: powered.den, den: powered.num };
  }
  const b = rationalForm(e.right);
  if (!a || !b) return null;
  switch (e.op) {
    case '+':
    case '-': {
      const bNum = e.op === '+' ? b.num : negate(b.num);
      return { num: addPoly(mulPoly(a.num, b.den), mulPoly(bNum, a.den)), den: mulPoly(a.den, b.den) };
    }
    case '*':
      return { num: mulPoly(a.num, b.num), den: mulPoly(a.den, b.den) };
    case '/':
      if (isZeroPoly(b.num)) return null;
      return { num: mulPoly(a.num, b.den), den: mulPoly(a.den, b.num) };
  }
}

export function isZeroPolynomial(p: Polynomial): boolean {
  return isZeroPoly(p);
}

/** True when e is a polynomial whose coefficients, from lowest power up, equal the given integers. */
export function polyEquals(e: Expr, coefficients: readonly number[]): boolean {
  const p = toPolynomial(e);
  return p !== null && p.length === coefficients.length && p.every((c, i) => c.denominator === 1n && c.numerator === BigInt(coefficients[i]));
}

export function evalPoly(p: Polynomial, a: Rational): Rational {
  return p.reduceRight((acc, coefficient) => radd(rmul(acc, a), coefficient), ZERO);
}

/** Divides p by (x - a) exactly; the remainder is returned so callers can test for a root. */
export function divideByLinear(p: Polynomial, a: Rational): { quotient: Polynomial; remainder: Rational } {
  const n = p.length - 1;
  if (n === 0) return { quotient: [ZERO], remainder: p[0] };
  const quotient: Rational[] = new Array<Rational>(n).fill(ZERO);
  let carry: Rational = ZERO;
  for (let k = n; k >= 1; k--) {
    carry = radd(p[k], rmul(a, carry));
    quotient[k - 1] = carry;
  }
  return { quotient, remainder: radd(p[0], rmul(a, carry)) };
}

/** Removes every factor (x - a) from p and reports how many there were. */
export function rootMultiplicity(p: Polynomial, a: Rational): { multiplicity: number; reduced: Polynomial } {
  let current = p;
  let multiplicity = 0;
  while (current.length > 1) {
    const step = divideByLinear(current, a);
    if (!isZeroR(step.remainder)) break;
    current = step.quotient;
    multiplicity += 1;
  }
  return { multiplicity, reduced: current };
}

/** Polynomial long division: p = quotient * d + remainder. Requires d to be nonzero. */
export function polyDivide(p: Polynomial, d: Polynomial): { quotient: Polynomial; remainder: Polynomial } {
  const lead = d[d.length - 1];
  const remainder: Rational[] = [...p];
  const quotient: Rational[] = new Array<Rational>(Math.max(1, p.length - d.length + 1)).fill(ZERO);
  for (let k = remainder.length - d.length; k >= 0; k--) {
    const factor = rdiv(remainder[k + d.length - 1], lead);
    quotient[k] = factor;
    d.forEach((coefficient, j) => {
      remainder[k + j] = radd(remainder[k + j], rneg(rmul(factor, coefficient)));
    });
  }
  const trimmed = remainder.slice(0, Math.max(1, d.length - 1));
  return { quotient, remainder: trimmed };
}
