import { differentiate } from '@/calculus/differentiate';
import { CalculusError } from '@/calculus/errors';
import { evalAt } from '@/calculus/evaluate';
import type { Expr } from '@/calculus/expr';
import { formatExpr } from '@/calculus/format';
import { simplify } from '@/calculus/simplify';
import { bisection } from '@/numerics/roots';

export type Stability = 'attracting' | 'repelling' | 'neutral';

export interface FixedPoint {
  readonly x: number;
  /** f′ at the fixed point. */
  readonly slope: number;
  readonly stability: Stability;
}

export type RecurrenceOutcome =
  | { readonly kind: 'converges'; readonly limit: number; readonly steps: number; readonly slow: boolean }
  | { readonly kind: 'diverges'; readonly sign: 1 | -1 | 0 }
  | { readonly kind: 'cycles'; readonly period: number; readonly cycle: readonly number[] }
  | { readonly kind: 'bounded' }
  | { readonly kind: 'undefined'; readonly step: number };

export interface RecurrenceRun {
  readonly orbit: readonly number[];
  readonly outcome: RecurrenceOutcome;
  readonly fixedPoints: readonly FixedPoint[];
  /** f′(x) in closed form, or null when it was approximated numerically. */
  readonly derivativeText: string | null;
}

const MAX_STEPS = 5000;
const BLOW_UP = 1e100;
const MAX_FIXED_POINTS = 12;

function findCycle(orbit: readonly number[]): readonly number[] | null {
  const n = orbit.length;
  for (let period = 2; period <= 32; period += 1) {
    if (n < 8 * period + 64) break;
    let matches = true;
    for (let i = 1; i <= 4 * period && matches; i += 1) {
      const here = orbit[n - i];
      const there = orbit[n - i - period];
      matches = Math.abs(here - there) <= 1e-9 * (1 + Math.abs(here));
    }
    if (matches) return orbit.slice(n - period);
  }
  return null;
}

export function findFixedPoints(f: (x: number) => number, derivative: (x: number) => number, lower: number, upper: number): FixedPoint[] {
  const g = (x: number) => f(x) - x;
  const samples = 8000;
  const roots: number[] = [];
  let previousX = lower;
  let previousG = g(lower);
  if (previousG === 0) roots.push(lower);
  for (let i = 1; i <= samples; i += 1) {
    const x = lower + ((upper - lower) * i) / samples;
    const value = g(x);
    if (value === 0 && Number.isFinite(value)) roots.push(x);
    else if (Number.isFinite(value) && Number.isFinite(previousG) && previousG !== 0 && Math.sign(value) !== Math.sign(previousG)) {
      const run = bisection(g, previousX, x, 1e-14, 200);
      if (run.converged && run.residual <= 1e-7 * (1 + Math.abs(run.root))) roots.push(run.root);
    }
    previousX = x;
    previousG = value;
  }
  const distinct: number[] = [];
  for (const root of roots) if (!distinct.some((other) => Math.abs(other - root) < 1e-9 * (1 + Math.abs(root)))) distinct.push(root);
  return distinct.slice(0, MAX_FIXED_POINTS).map((x) => {
    const slope = derivative(x);
    const magnitude = Math.abs(slope);
    const stability: Stability = magnitude < 1 - 1e-9 ? 'attracting' : magnitude > 1 + 1e-9 ? 'repelling' : 'neutral';
    return { x, slope, stability };
  });
}

/**
 * Iterates aₙ₊₁ = f(aₙ) from a₀ and describes what happens: convergence to a fixed point, divergence,
 * a repeating cycle, or aperiodic behaviour. Also finds every fixed point of f in a window around the orbit
 * and classifies it by |f′|.
 */
export function runRecurrence(expr: Expr, x0: number): RecurrenceRun {
  const f = (x: number): number => evalAt(expr, x);
  let derivative: (x: number) => number;
  let derivativeText: string | null = null;
  try {
    const symbolic = differentiate(expr);
    derivative = (x) => evalAt(symbolic.expr, x);
    derivativeText = formatExpr(simplify(symbolic.expr));
  } catch (error) {
    if (!(error instanceof CalculusError)) throw error;
    derivative = (x) => {
      const h = 1e-6 * Math.max(1, Math.abs(x));
      return (f(x + h) - f(x - h)) / (2 * h);
    };
  }

  const orbit: number[] = [x0];
  let outcome: RecurrenceOutcome | null = null;
  let quiet = 0;
  for (let step = 1; step <= MAX_STEPS && outcome === null; step += 1) {
    const x = orbit[orbit.length - 1];
    const next = f(x);
    if (Number.isNaN(next)) {
      outcome = { kind: 'undefined', step };
    } else if (!Number.isFinite(next) || Math.abs(next) > BLOW_UP) {
      outcome = { kind: 'diverges', sign: next > 0 ? 1 : -1 };
    } else {
      orbit.push(next);
      quiet = Math.abs(next - x) <= 1e-14 * (1 + Math.abs(next)) ? quiet + 1 : 0;
      if (quiet >= 2) outcome = { kind: 'converges', limit: next, steps: step, slow: false };
    }
  }
  if (outcome === null) {
    const last = orbit[orbit.length - 1];
    const lastStep = Math.abs(last - orbit[orbit.length - 2]);
    const cycle = findCycle(orbit);
    if (cycle) outcome = { kind: 'cycles', period: cycle.length, cycle };
    else if (lastStep < 1e-6 * (1 + Math.abs(last)) && lastStep < Math.abs(orbit[orbit.length - 11] - orbit[orbit.length - 12])) outcome = { kind: 'converges', limit: last, steps: MAX_STEPS, slow: true };
    else outcome = { kind: 'bounded' };
  }

  const finite = orbit.slice(0, 400).filter((value) => Math.abs(value) < 1e6);
  const lower = Math.min(-10, ...finite) - 1;
  const upper = Math.max(10, ...finite) + 1;
  const fixedPoints = findFixedPoints(f, derivative, lower, upper);
  if (outcome.kind === 'converges') {
    const limit = outcome.limit;
    if (!fixedPoints.some((point) => Math.abs(point.x - limit) <= 1e-6 * (1 + Math.abs(point.x)))) {
      // The scan window can miss a limit far from the orbit's start, so make sure the limit itself is listed.
      const slope = derivative(limit);
      const magnitude = Math.abs(slope);
      fixedPoints.push({ x: limit, slope, stability: magnitude < 1 - 1e-9 ? 'attracting' : magnitude > 1 + 1e-9 ? 'repelling' : 'neutral' });
    }
  }
  return { orbit, outcome, fixedPoints, derivativeText };
}
