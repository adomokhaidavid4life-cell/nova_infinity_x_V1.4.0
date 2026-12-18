import type { TermFunction } from './term';

/** Neumaier's compensated summation, which keeps the rounding error of long sums near one unit in the last place. */
export class CompensatedSum {
  private sum = 0;
  private compensation = 0;

  add(x: number): void {
    const t = this.sum + x;
    if (Math.abs(this.sum) >= Math.abs(x)) this.compensation += this.sum - t + x;
    else this.compensation += x - t + this.sum;
    this.sum = t;
  }

  get value(): number {
    return this.sum + this.compensation;
  }
}

/** Sum of f(n) for n = from..to inclusive, or NaN when any term is not finite. */
export function sumRange(f: TermFunction, from: number, to: number): number {
  const total = new CompensatedSum();
  for (let n = from; n <= to; n += 1) {
    const term = f(n);
    if (!Number.isFinite(term)) return Number.NaN;
    total.add(term);
  }
  return total.value;
}

interface Quadrature {
  readonly nodes: readonly number[];
  readonly weights: readonly number[];
}

const cache = new Map<number, Quadrature>();

/** Gauss–Legendre nodes and weights on [-1, 1], found by Newton's method on the Legendre polynomial. */
export function gaussLegendre(n: number): Quadrature {
  const cached = cache.get(n);
  if (cached) return cached;
  const nodes = new Array<number>(n).fill(0);
  const weights = new Array<number>(n).fill(0);
  for (let i = 0; i < Math.floor((n + 1) / 2); i += 1) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let derivative = 1;
    for (let iteration = 0; iteration < 100; iteration += 1) {
      let p1 = 1;
      let p2 = 0;
      for (let j = 0; j < n; j += 1) {
        const p3 = p2;
        p2 = p1;
        p1 = ((2 * j + 1) * z * p2 - j * p3) / (j + 1);
      }
      derivative = (n * (z * p1 - p2)) / (z * z - 1);
      const previous = z;
      z = previous - p1 / derivative;
      if (Math.abs(z - previous) < 1e-15) break;
    }
    nodes[i] = -z;
    nodes[n - 1 - i] = z;
    weights[i] = 2 / ((1 - z * z) * derivative * derivative);
    weights[n - 1 - i] = weights[i];
  }
  const result = { nodes, weights };
  cache.set(n, result);
  return result;
}

const GAUSS_POINTS = 16;

function integrateBlock(f: (x: number) => number, left: number, right: number): number {
  const { nodes, weights } = gaussLegendre(GAUSS_POINTS);
  const half = (right - left) / 2;
  const mid = (left + right) / 2;
  let total = 0;
  for (let i = 0; i < GAUSS_POINTS; i += 1) total += weights[i] * f(mid + half * nodes[i]);
  return total * half;
}

/**
 * Integral of f from start to infinity, as a sum over blocks [L, 2L], [2L, 4L], ... each done with Gauss–Legendre.
 * For a term that decays like x^-p the blocks shrink by a factor 2^(1-p), so p > 1 converges. Returns null when
 * the blocks do not shrink fast enough to trust a remainder estimate, or when f is not finite.
 */
export function integralToInfinity(f: (x: number) => number, start: number): number | null {
  let total = 0;
  let left = start;
  let previousBlock = 0;
  let block = 0;
  for (let k = 0; k < 120; k += 1) {
    previousBlock = block;
    block = integrateBlock(f, left, 2 * left);
    if (!Number.isFinite(block)) return null;
    total += block;
    left *= 2;
    if (Math.abs(block) <= 1e-18 * Math.abs(total) || block === 0) return total;
  }
  const ratio = previousBlock !== 0 ? block / previousBlock : Number.NaN;
  if (!(ratio > 0 && ratio < 0.97)) return null;
  return total + (block * ratio) / (1 - ratio);
}

export interface TailSum {
  readonly value: number;
  /** Difference between the estimates made from N and from 2N, a practical measure of the remaining error. */
  readonly error: number;
}

function eulerMaclaurin(a: (x: number) => number, start: number, cutoff: number): number | null {
  const direct = new CompensatedSum();
  for (let n = start; n < cutoff; n += 1) {
    const term = a(n);
    if (!Number.isFinite(term)) return null;
    direct.add(term);
  }
  const tail = integralToInfinity(a, cutoff);
  if (tail === null) return null;
  const h = 1e-3 * cutoff;
  const slope = (a(cutoff + h) - a(cutoff - h)) / (2 * h);
  const value = direct.value + tail + a(cutoff) / 2 - slope / 12;
  return Number.isFinite(value) ? value : null;
}

/**
 * Sum of a(n) for n >= start when a(x) is smooth and decays like a power of x.
 * Adds the first terms directly and replaces the rest by the Euler–Maclaurin formula
 * (integral + half the first omitted term − a′/12). Returns null when it cannot be trusted.
 */
export function sumWithEulerMaclaurin(a: (x: number) => number, start: number): TailSum | null {
  const first = Math.max(start, 1000);
  const coarse = eulerMaclaurin(a, start, first);
  const fine = eulerMaclaurin(a, start, 2 * first);
  if (coarse === null || fine === null) return null;
  return { value: fine, error: Math.max(Math.abs(fine - coarse), 4 * Number.EPSILON * Math.abs(fine)) };
}

/**
 * Cohen–Villegas–Zagier acceleration of Σ (−1)^k b(k), k = 0, 1, 2, ...
 * Converges geometrically (about 5.8^-n) when b is a smooth, positive, decreasing sequence such as 1/(k+1).
 */
export function cvzAlternating(b: (k: number) => number, n: number): number {
  let d = Math.pow(3 + Math.sqrt(8), n);
  d = (d + 1 / d) / 2;
  let power = -1;
  let c = -d;
  let sum = 0;
  for (let k = 0; k < n; k += 1) {
    c = power - c;
    sum += c * b(k);
    power = ((k + n) * (k - n) * power) / ((k + 0.5) * (k + 1));
  }
  return sum / d;
}

/** Counts how many terms from `start` are needed before they are negligible next to the sum, up to a limit. */
export function sumUntilNegligible(a: TermFunction, start: number, maxTerms: number): { value: number; last: number; terms: number; settled: boolean } | null {
  const total = new CompensatedSum();
  let small = 0;
  let last = 0;
  for (let k = 0; k < maxTerms; k += 1) {
    const term = a(start + k);
    if (!Number.isFinite(term)) return null;
    total.add(term);
    last = term;
    if (Math.abs(term) <= 1e-18 * Math.max(Math.abs(total.value), 1e-300) || term === 0) {
      small += 1;
      if (small >= 5) return { value: total.value, last, terms: k + 1, settled: true };
    } else {
      small = 0;
    }
  }
  return { value: total.value, last, terms: maxTerms, settled: false };
}
