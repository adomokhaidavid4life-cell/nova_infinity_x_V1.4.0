import { polynomialRoots, type Complex } from '@/complex';
import { formatRational } from '@/math/format';
import { MathError } from '@/math/errors';
import { createRational, type Rational } from '@/math/rational';
import { ONE, ZERO, isOne, isZero, rAdd, rDiv, rMul, rNeg, rInt, toNumber } from './entries';
import { inverse, nullspaceBasis } from './elimination';
import { add, identity, multiply, requireSquare, scale, subtract, trace, type Matrix, type Vector } from './matrix';

export function characteristicPolynomial(a: Matrix): Vector {
  requireSquare(a, 'The characteristic polynomial');
  const n = a.length;
  let previous: Matrix = scale(ZERO, identity(n));
  let previousCoefficient: Rational = ONE;
  const coefficients: Vector = [ONE];
  for (let k = 1; k <= n; k++) {
    const current = add(multiply(a, previous), scale(previousCoefficient, identity(n)));
    const coefficient = rNeg(rDiv(trace(multiply(a, current)), rInt(k)));
    coefficients.push(coefficient);
    previous = current;
    previousCoefficient = coefficient;
  }
  return coefficients;
}

export function polynomialText(coefficients: Vector): string {
  const degree = coefficients.length - 1;
  const terms = coefficients.flatMap((c, k) => {
    if (isZero(c)) return [];
    const power = degree - k;
    const magnitude = c.numerator < 0n ? rNeg(c) : c;
    const digits = isOne(magnitude) && power > 0 ? '' : formatRational(magnitude);
    const variable = power === 0 ? '' : power === 1 ? 'λ' : `λ^${power}`;
    return [{ negative: c.numerator < 0n, body: `${digits}${variable}` || '1' }];
  });
  if (terms.length === 0) return '0';
  return terms
    .map((term, index) => {
      if (index === 0) return `${term.negative ? '−' : ''}${term.body}`;
      return ` ${term.negative ? '−' : '+'} ${term.body}`;
    })
    .join('');
}

const ROOT_SEARCH_LIMIT = 10n ** 12n;

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

function divisors(n: bigint): bigint[] | null {
  const magnitude = n < 0n ? -n : n;
  if (magnitude > ROOT_SEARCH_LIMIT) return null;
  const found: bigint[] = [];
  for (let d = 1n; d * d <= magnitude; d++) {
    if (magnitude % d !== 0n) continue;
    found.push(d);
    if (d * d !== magnitude) found.push(magnitude / d);
  }
  return found;
}

function rationalRootCandidates(poly: Vector): Rational[] | null {
  const denominatorLcm = poly.reduce((acc, c) => (acc / gcd(acc, c.denominator)) * c.denominator, 1n);
  const integers = poly.map((c) => c.numerator * (denominatorLcm / c.denominator));
  const constant = integers[integers.length - 1] ?? 0n;
  const leading = integers[0] ?? 1n;
  const numerators = divisors(constant);
  const denominators = divisors(leading);
  if (!numerators || !denominators) return null;

  const seen = new Map<string, Rational>();
  const add = (candidate: Rational | null) => {
    if (candidate) seen.set(formatRational(candidate), candidate);
  };
  if (constant === 0n) add(ZERO);
  for (const p of numerators) {
    for (const q of denominators) {
      add(createRational(p, q));
      add(createRational(-p, q));
    }
  }
  return [...seen.values()];
}

function evaluate(poly: Vector, x: Rational): Rational {
  return poly.reduce((value, c) => rAdd(rMul(value, x), c), ZERO);
}

function deflate(poly: Vector, root: Rational): Vector {
  const quotient: Vector = [poly[0] ?? ONE];
  for (let i = 1; i < poly.length - 1; i++) {
    quotient.push(rAdd(poly[i] ?? ZERO, rMul(root, quotient[i - 1] ?? ZERO)));
  }
  return quotient;
}

function findRationalRoot(poly: Vector): Rational | null {
  const candidates = rationalRootCandidates(poly) ?? [];
  return candidates.find((candidate) => isZero(evaluate(poly, candidate))) ?? null;
}

export interface Spectrum {
  exact: Rational[];
  approximate: Complex[];
}

export function eigenvalues(coefficients: Vector): Spectrum {
  let poly = coefficients;
  const exact: Rational[] = [];
  while (poly.length > 2) {
    const root = findRationalRoot(poly);
    if (!root) break;
    exact.push(root);
    poly = deflate(poly, root);
  }
  if (poly.length === 2) {
    exact.push(rNeg(rDiv(poly[1] ?? ZERO, poly[0] ?? ONE)));
    return { exact, approximate: [] };
  }
  return { exact, approximate: polynomialRoots(poly.map((c) => ({ re: toNumber(c), im: 0 }))) };
}

export function eigenvectorBasis(a: Matrix, lambda: Rational): Vector[] {
  return nullspaceBasis(subtract(a, scale(lambda, identity(a.length))));
}

export function matrixPower(a: Matrix, k: number): Matrix {
  requireSquare(a, 'A matrix power');
  let base = a;
  if (k < 0) {
    const inverted = inverse(a).inverse;
    if (!inverted) throw new MathError('The matrix is singular, so it has no negative power.', 'domain');
    base = inverted;
  }
  let result = identity(a.length);
  for (let i = 0; i < Math.abs(k); i++) result = multiply(result, base);
  return result;
}
