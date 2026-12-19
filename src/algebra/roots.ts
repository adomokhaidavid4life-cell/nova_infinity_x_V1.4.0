import { type Rational } from '@/math/rational';
import { AlgebraError } from './errors';
import { ratAdd, ratMul, ratSub, ZERO, isZeroRat, approxRat, rat } from './polynomial';
import { ratDiv, trimCoefficients } from './ratio';

export type Root =
  | { readonly exact: true; readonly a: Rational; readonly b: Rational; readonly radicand: bigint }
  | { readonly exact: false; readonly value: number };

export interface RootEntry {
  readonly root: Root;
  readonly multiplicity: number;
}

export interface RootAnalysis {
  readonly roots: RootEntry[];
  readonly exact: boolean;
}

const MAX_ENUMERABLE = 1_000_000_000_000n;
const RATIONAL_ROOT_ONLY = 1n;

export function rationalRoot(value: Rational): Root {
  return { exact: true, a: value, b: ZERO, radicand: RATIONAL_ROOT_ONLY };
}

export function rootValue(root: Root): number {
  return root.exact ? approxRat(root.a) + approxRat(root.b) * Math.sqrt(Number(root.radicand)) : root.value;
}

export function rootKey(root: Root): string {
  return root.exact
    ? `${root.a.numerator}/${root.a.denominator}|${root.b.numerator}/${root.b.denominator}|${root.radicand}`
    : `approx:${root.value.toPrecision(12)}`;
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

export function exactSquareRoot(value: Rational): Rational | null {
  if (value.numerator < 0n) return null;
  const top = isqrt(value.numerator);
  const bottom = isqrt(value.denominator);
  if (top * top !== value.numerator || bottom * bottom !== value.denominator) return null;
  return rat(top, bottom);
}

function splitSquares(value: bigint): { outside: bigint; inside: bigint } {
  let outside = 1n;
  let inside = value;
  for (let d = 2n; d * d <= inside && d <= 100_000n; d++) {
    while (inside % (d * d) === 0n) {
      outside *= d;
      inside /= d * d;
    }
  }
  return { outside, inside };
}

function quadraticRoots(a: Rational, b: Rational, c: Rational): RootEntry[] {
  const discriminant = ratSub(ratMul(b, b), ratMul(rat(4n), ratMul(a, c)));
  if (discriminant.numerator < 0n) return [];
  const centre = ratDiv(ratMul(b, rat(-1n)), ratMul(rat(2n), a));
  if (isZeroRat(discriminant)) return [{ root: rationalRoot(centre), multiplicity: 2 }];
  const twoA = ratMul(rat(2n), a);
  const sqrtExact = exactSquareRoot(discriminant);
  if (sqrtExact) {
    const offset = ratDiv(sqrtExact, twoA);
    return [
      { root: rationalRoot(ratAdd(centre, offset)), multiplicity: 1 },
      { root: rationalRoot(ratSub(centre, offset)), multiplicity: 1 },
    ];
  }
  const { outside, inside } = splitSquares(discriminant.numerator * discriminant.denominator);
  const coef = ratDiv(rat(outside, discriminant.denominator), twoA);
  const negated = { numerator: -coef.numerator, denominator: coef.denominator };
  return [
    { root: { exact: true, a: centre, b: coef, radicand: inside }, multiplicity: 1 },
    { root: { exact: true, a: centre, b: negated, radicand: inside }, multiplicity: 1 },
  ];
}

function evaluateExact(coefs: readonly Rational[], x: Rational): Rational {
  let result = ZERO;
  for (let i = coefs.length - 1; i >= 0; i--) result = ratAdd(ratMul(result, x), coefs[i]);
  return result;
}

function deflate(coefs: readonly Rational[], r: Rational): Rational[] {
  const n = coefs.length - 1;
  const quotient: Rational[] = Array.from({ length: n }, () => ZERO);
  quotient[n - 1] = coefs[n];
  for (let k = n - 1; k >= 1; k--) quotient[k - 1] = ratAdd(coefs[k], ratMul(r, quotient[k]));
  return quotient;
}

function divisors(value: bigint): bigint[] {
  const n = value < 0n ? -value : value;
  const found: bigint[] = [];
  for (let d = 1n; d * d <= n; d++) {
    if (n % d === 0n) {
      found.push(d);
      if (d * d !== n) found.push(n / d);
    }
  }
  return found;
}

function findRationalRoot(coefs: readonly Rational[]): Rational | null {
  let lcm = 1n;
  for (const c of coefs) lcm = (lcm * c.denominator) / gcdBig(lcm, c.denominator);
  const integers = coefs.map((c) => (c.numerator * (lcm / c.denominator)));
  const constant = integers[0];
  const leading = integers[integers.length - 1];
  if (constant === 0n) return rat(0n);
  if (absBig(constant) > MAX_ENUMERABLE || absBig(leading) > MAX_ENUMERABLE) return null;
  for (const p of divisors(constant)) {
    for (const q of divisors(leading)) {
      for (const sign of [1n, -1n]) {
        const candidate = rat(sign * p, q);
        if (isZeroRat(evaluateExact(coefs, candidate))) return candidate;
      }
    }
  }
  return null;
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

function absBig(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function numericRoots(coefs: readonly Rational[]): number[] {
  const floats = coefs.map(approxRat);
  const lead = floats[floats.length - 1];
  const bound = 1 + Math.max(...floats.slice(0, -1).map((c) => Math.abs(c / lead)));
  const evaluate = (x: number) => floats.reduceRight((acc, c) => acc * x + c, 0);
  const steps = 4000;
  const found: number[] = [];
  let previousX = -bound;
  let previousY = evaluate(previousX);
  for (let i = 1; i <= steps; i++) {
    const x = -bound + (2 * bound * i) / steps;
    const y = evaluate(x);
    if (y === 0) found.push(x);
    else if (previousY !== 0 && Math.sign(previousY) !== Math.sign(y)) {
      let lo = previousX;
      let hi = x;
      for (let k = 0; k < 200; k++) {
        const mid = (lo + hi) / 2;
        if (Math.sign(evaluate(mid)) === Math.sign(evaluate(lo))) lo = mid;
        else hi = mid;
      }
      found.push((lo + hi) / 2);
    }
    previousX = x;
    previousY = y;
  }
  return found;
}

function addEntry(entries: RootEntry[], root: Root, multiplicity: number): void {
  const key = rootKey(root);
  const existing = entries.find((entry) => rootKey(entry.root) === key);
  if (existing) {
    entries[entries.indexOf(existing)] = { root: existing.root, multiplicity: existing.multiplicity + multiplicity };
  } else {
    entries.push({ root, multiplicity });
  }
}

export function analyseRoots(input: readonly Rational[]): RootAnalysis {
  let coefs = trimCoefficients(input);
  if (coefs.length === 0) throw new AlgebraError('Every value is a solution, so there are no specific roots', 'unsupported');
  const entries: RootEntry[] = [];
  let exact = true;
  while (coefs.length > 1 && isZeroRat(coefs[0])) {
    addEntry(entries, rationalRoot(ZERO), 1);
    coefs = coefs.slice(1);
  }
  while (coefs.length > 1) {
    const degree = coefs.length - 1;
    if (degree === 1) {
      addEntry(entries, rationalRoot(ratDiv(ratMul(coefs[0], rat(-1n)), coefs[1])), 1);
      break;
    }
    if (degree === 2) {
      for (const entry of quadraticRoots(coefs[2], coefs[1], coefs[0])) addEntry(entries, entry.root, entry.multiplicity);
      break;
    }
    const candidate = findRationalRoot(coefs);
    if (candidate) {
      addEntry(entries, rationalRoot(candidate), 1);
      coefs = trimCoefficients(deflate(coefs, candidate));
      continue;
    }
    exact = false;
    for (const value of numericRoots(coefs)) addEntry(entries, { exact: false, value }, 1);
    break;
  }
  entries.sort((x, y) => rootValue(x.root) - rootValue(y.root));
  return { roots: entries, exact };
}

