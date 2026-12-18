import { describe, expect, it } from 'vitest';
import { differentiate } from '@/calculus/differentiate';
import { evalAt } from '@/calculus/evaluate';
import { parseExpression } from '@/calculus/expr';
import { bisection, newton, secant } from './roots';

/** A small seeded generator, so the polynomials are the same on every run. */
function generator(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

interface Polynomial {
  readonly source: string;
  readonly roots: readonly number[];
  readonly bracket: readonly [number, number];
}

/** Polynomials with known real roots, written without exponent notation, which the parser would misread. */
function randomPolynomials(count: number): Polynomial[] {
  const random = generator(11);
  const out: Polynomial[] = [];
  while (out.length < count) {
    const degree = 2 + Math.floor(random() * 4);
    const roots = Array.from({ length: degree }, () => -3 + 6 * random()).sort((a, b) => a - b);
    let coefficients = [1];
    for (const root of roots) {
      const next = new Array<number>(coefficients.length + 1).fill(0);
      coefficients.forEach((c, i) => {
        next[i] += c;
        next[i + 1] -= root * c;
      });
      coefficients = next;
    }
    const value = (x: number) => coefficients.reduce((total, c) => total * x + c, 0);
    const brackets: [number, number][] = [];
    for (let j = 0; j < 70; j += 1) {
      const a = -3.5 + (7 * j) / 70;
      const b = -3.5 + (7 * (j + 1)) / 70;
      if (value(a) * value(b) < 0) brackets.push([a, b]);
    }
    if (brackets.length === 0) continue;
    const source = coefficients.map((c, i) => `(${c.toFixed(12)})*x^${degree - i}`).join(' + ');
    out.push({ source, roots, bracket: brackets[Math.floor(random() * brackets.length)] });
  }
  return out;
}

const nearest = (x: number, roots: readonly number[]) => Math.min(...roots.map((root) => Math.abs(root - x)));

describe('root finding on random polynomials with known roots', () => {
  const polynomials = randomPolynomials(120);

  it('keeps bisection’s guaranteed error bound: a true root is always within the quoted bound', () => {
    for (const { source, roots, bracket } of polynomials) {
      const expr = parseExpression(source);
      const run = bisection((x) => evalAt(expr, x), bracket[0], bracket[1], 1e-10, 200);
      expect(run.converged, source).toBe(true);
      expect(nearest(run.root, roots), source).toBeLessThanOrEqual(run.error + 1e-8);
    }
  });

  it('never reports convergence to something that is not a root, for Newton and secant', () => {
    for (const { source, roots, bracket } of polynomials) {
      const expr = parseExpression(source);
      const f = (x: number) => evalAt(expr, x);
      const derivative = differentiate(expr);
      const newtonRun = newton(f, (x) => evalAt(derivative.expr, x), (bracket[0] + bracket[1]) / 2, 1e-12, 100);
      if (newtonRun.converged) expect(nearest(newtonRun.root, roots), `newton ${source}`).toBeLessThan(1e-6);
      const secantRun = secant(f, bracket[0], bracket[1], 1e-12, 100);
      if (secantRun.converged) expect(nearest(secantRun.root, roots), `secant ${source}`).toBeLessThan(1e-6);
    }
  });

  it('converges for polynomials started inside a sign-change bracket', () => {
    const converged = polynomials.filter(({ source, bracket }) => {
      const expr = parseExpression(source);
      return secant((x) => evalAt(expr, x), bracket[0], bracket[1], 1e-12, 100).converged;
    });
    expect(converged.length).toBeGreaterThanOrEqual(polynomials.length * 0.95);
  });
});
