import type { Rational } from '@/math/rational';
import { CalculusError } from './errors';
import { evalAt } from './evaluate';
import { formatApprox, formatExpr } from './format';
import { bin, num, numR, type Expr } from './expr';
import { pointTarget, type Target } from './bounds';
import { computeLimit, type LimitResult } from './limits';
import { integrateIndefinite } from './integrate';
import { exactDenominatorRoot } from './continuity';
import { rationalForm } from './rational-function';
import { findRoots, SCAN_MAX, SCAN_MIN } from './scan';
import { polynomialExpr, simplify } from './simplify';

export type ImproperVerdict = 'convergent' | 'divergent' | 'unresolved';

export interface ImproperPiece {
  readonly description: string;
  readonly verdict: ImproperVerdict;
  readonly value: number | null;
  readonly reason: string;
}

export interface ImproperResult {
  readonly verdict: ImproperVerdict;
  readonly value: Expr | null;
  readonly approx: number | null;
  readonly exact: boolean;
  readonly summary: string;
  readonly pieces: readonly ImproperPiece[];
  readonly steps: readonly string[];
}

interface Node {
  readonly target: Target;
  readonly at: number;
}

const nodeAt = (t: Target): number => (t.kind === 'infinity' ? t.sign * Infinity : t.approx);

const boundText = (t: Target): string => (t.kind === 'infinity' ? (t.sign > 0 ? '∞' : '−∞') : formatExpr(t.expr));

const unresolved = (summary: string): ImproperResult => ({
  verdict: 'unresolved',
  value: null,
  approx: null,
  exact: false,
  summary,
  pieces: [],
  steps: [],
});

/** Interior points where the denominator vanishes, placed exactly when they are rational. */
function interiorSingularities(f: Expr, lower: Target, upper: Target): { nodes: Node[]; failure: string | null } {
  const form = rationalForm(f);
  if (!form) return { nodes: [], failure: null };
  const lo = lower.kind === 'infinity' ? SCAN_MIN : lower.approx;
  const hi = upper.kind === 'infinity' ? SCAN_MAX : upper.approx;
  const denExpr = polynomialExpr(form.den);
  const nodes: Node[] = [];
  for (const c of findRoots((x) => evalAt(denExpr, x), lo, hi)) {
    if (c <= lo || c >= hi) continue;
    const exact: Rational | null = exactDenominatorRoot(c, form.den);
    if (!exact) return { nodes: [], failure: `A singularity at x ≈ ${formatApprox(c)} could not be placed exactly.` };
    nodes.push({ target: pointTarget(numR(exact)), at: c });
  }
  return { nodes, failure: null };
}

interface PieceOutcome {
  readonly verdict: ImproperVerdict;
  readonly value: number | null;
  readonly exprValue: Expr | null;
  readonly reason: string;
}

function pieceFrom(lowerLimit: LimitResult, upperLimit: LimitResult): PieceOutcome {
  if (lowerLimit.verdict === 'unresolved' || upperLimit.verdict === 'unresolved') {
    return { verdict: 'unresolved', value: null, exprValue: null, reason: 'an endpoint limit of the antiderivative could not be settled' };
  }
  if (lowerLimit.verdict !== 'exists') return { verdict: 'divergent', value: null, exprValue: null, reason: lowerLimit.summary };
  if (upperLimit.verdict !== 'exists') return { verdict: 'divergent', value: null, exprValue: null, reason: upperLimit.summary };
  const low = lowerLimit.value?.kind === 'finite' ? lowerLimit.value : null;
  const high = upperLimit.value?.kind === 'finite' ? upperLimit.value : null;
  if (!low || !high) return { verdict: 'unresolved', value: null, exprValue: null, reason: 'an endpoint limit has no finite value' };
  const exprValue = high.expr && low.expr ? simplify(bin('-', high.expr, low.expr)) : null;
  return { verdict: 'convergent', value: high.approx - low.approx, exprValue, reason: '' };
}

/**
 * Improper integral over [lower, upper], settled by one-sided limits of an exact antiderivative.
 * Infinite ends and singular interior points split the range into pieces; each piece must converge.
 */
export function computeImproper(f: Expr, lower: Target, upper: Target): ImproperResult {
  if (nodeAt(lower) > nodeAt(upper)) {
    const reversed = computeImproper(f, upper, lower);
    return {
      ...reversed,
      value: reversed.value ? simplify(bin('*', num(-1), reversed.value)) : null,
      approx: reversed.approx === null ? null : -reversed.approx,
      steps: ['Reversed limits flip the sign.', ...reversed.steps],
    };
  }
  if (nodeAt(lower) === nodeAt(upper)) {
    return { verdict: 'convergent', value: num(0), approx: 0, exact: true, summary: 'Equal limits give zero.', pieces: [], steps: [] };
  }

  let antiderivative: Expr;
  const steps: string[] = [];
  try {
    const found = integrateIndefinite(f);
    antiderivative = found.expr;
    steps.push(`Antiderivative F(x) = ${formatExpr(antiderivative)}.`);
  } catch (error) {
    if (!(error instanceof CalculusError)) throw error;
    return unresolved('No exact antiderivative was found, so this improper integral cannot be settled yet.');
  }

  const breaks: Node[] = [];
  if (lower.kind === 'infinity' && upper.kind === 'infinity') {
    breaks.push({ target: pointTarget(num(0)), at: 0 });
  }
  const singular = interiorSingularities(f, lower, upper);
  if (singular.failure) return unresolved(singular.failure);
  breaks.push(...singular.nodes);
  const interior = [...breaks].sort((a, b) => a.at - b.at);
  const nodes: Node[] = [
    { target: lower, at: nodeAt(lower) },
    ...interior.filter((n, i) => i === 0 || n.at !== interior[i - 1].at),
    { target: upper, at: nodeAt(upper) },
  ];

  const pieces: ImproperPiece[] = [];
  const outcomes: PieceOutcome[] = [];
  const limitResults: LimitResult[] = [];
  for (let i = 0; i < nodes.length - 1; i += 1) {
    const left = nodes[i].target;
    const right = nodes[i + 1].target;
    const lowerLimit = computeLimit(antiderivative, left, left.kind === 'point' ? 'right' : 'both');
    const upperLimit = computeLimit(antiderivative, right, right.kind === 'point' ? 'left' : 'both');
    limitResults.push(lowerLimit, upperLimit);
    const outcome = pieceFrom(lowerLimit, upperLimit);
    outcomes.push(outcome);
    pieces.push({ description: `from ${boundText(left)} to ${boundText(right)}`, verdict: outcome.verdict, value: outcome.value, reason: outcome.reason });
  }

  const failed = pieces.find((p) => p.verdict === 'divergent');
  if (failed) {
    return { verdict: 'divergent', value: null, approx: null, exact: false, summary: `The integral diverges: ${failed.reason}`, pieces, steps };
  }
  const unsettled = pieces.find((p) => p.verdict === 'unresolved');
  if (unsettled) return { ...unresolved(`The integral could not be settled: ${unsettled.reason}.`), pieces, steps };

  const approx = outcomes.reduce((sum, p) => sum + (p.value ?? 0), 0);
  const numerical = limitResults.some((r) => r.sides.some((s) => s.method === 'numerical'));
  const exprs = outcomes.map((p) => p.exprValue);
  const exact = !numerical && exprs.every((e): e is Expr => e !== null);
  const value = exact ? simplify(exprs.reduce((sum, e) => bin('+', sum, e as Expr))) : null;
  return {
    verdict: 'convergent',
    value,
    approx,
    exact,
    summary: exact
      ? `The integral converges to ${formatExpr(value as Expr)}.`
      : `The integral converges to about ${formatApprox(approx)} (numerical estimate).`,
    pieces,
    steps,
  };
}
