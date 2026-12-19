import { evalAt, isFiniteNumber } from './evaluate';
import { formatApprox, formatExpr } from './format';
import { bin, numR, X, type Expr } from './expr';
import { pointTarget, type Target } from './bounds';
import { computeLimit, type LimitResult, type Value } from './limits';
import { rationalForm, rootMultiplicity } from './rational-function';
import type { Rational } from '@/math/rational';
import { rat, rdiv } from './rationals';
import { polynomialExpr, simplify, type Polynomial } from './simplify';
import { findRoots } from './scan';

const TOLERANCE = 1e-9;
const BLOW_UP = 1e5;
const SIDE_STEPS = [1e-6, 1e-9];
const ROOT_DENOMINATORS = 12;

export type PointKind = 'continuous' | 'removable' | 'jump' | 'infinite' | 'no-limit';

export interface PointAnalysis {
  readonly kind: PointKind;
  readonly summary: string;
  readonly steps: readonly string[];
}

export interface Asymptote {
  readonly kind: 'vertical' | 'horizontal' | 'oblique';
  readonly equation: string;
  readonly method: 'exact' | 'numerical';
  readonly steps: readonly string[];
}

const finiteApprox = (result: LimitResult): number | null =>
  result.verdict === 'exists' && result.value?.kind === 'finite' ? result.value.approx : null;

const valueText = (v: Extract<Value, { kind: 'finite' }>): string => (v.expr ? formatExpr(simplify(v.expr)) : formatApprox(v.approx));

export function analysePoint(f: Expr, point: Expr): PointAnalysis {
  const target = pointTarget(point);
  const location = formatExpr(point);
  const both = computeLimit(f, target, 'both');
  const limit = finiteApprox(both);
  const fAt = evalAt(f, target.kind === 'point' ? target.approx : 0);
  if (limit !== null) {
    if (isFiniteNumber(fAt) && Math.abs(fAt - limit) <= TOLERANCE * (1 + Math.abs(limit))) {
      return { kind: 'continuous', summary: `f is continuous at ${location}: the limit equals f(${location}).`, steps: both.steps };
    }
    const reason = isFiniteNumber(fAt) ? `f(${location}) is different from the limit` : `f is undefined at ${location}`;
    return { kind: 'removable', summary: `Removable discontinuity at ${location}: ${reason}, but the limit exists.`, steps: both.steps };
  }
  if (both.verdict === 'infinite') {
    return { kind: 'infinite', summary: `Infinite discontinuity at ${location}. ${both.summary}`, steps: both.steps };
  }
  const left = computeLimit(f, target, 'left');
  const right = computeLimit(f, target, 'right');
  const leftValue = finiteApprox(left);
  const rightValue = finiteApprox(right);
  if (leftValue !== null && rightValue !== null && Math.abs(leftValue - rightValue) > TOLERANCE) {
    return {
      kind: 'jump',
      summary: `Jump discontinuity at ${location}: the left limit is ${formatApprox(leftValue)} and the right limit is ${formatApprox(rightValue)}.`,
      steps: [...left.steps, ...right.steps],
    };
  }
  if (left.verdict === 'infinite' || right.verdict === 'infinite') {
    return { kind: 'infinite', summary: `Infinite discontinuity at ${location}. ${both.summary}`, steps: [...left.steps, ...right.steps] };
  }
  return { kind: 'no-limit', summary: `No limit at ${location}, so f is discontinuous there. ${both.summary}`, steps: both.steps };
}

/** An exact rational t with the denominator root at t, when c is one with a small denominator. */
export function exactDenominatorRoot(c: number, den: Polynomial): Rational | null {
  for (let q = 1; q <= ROOT_DENOMINATORS; q += 1) {
    const p = Math.round(c * q);
    if (Math.abs(p / q - c) > TOLERANCE) continue;
    const candidate = rdiv(rat(p), rat(q));
    if (rootMultiplicity(den, candidate).multiplicity > 0) return candidate;
    return null;
  }
  return null;
}

function verticalAsymptotes(f: Expr): Asymptote[] {
  const form = rationalForm(f);
  if (!form) return [];
  const denExpr = polynomialExpr(form.den);
  const found: Asymptote[] = [];
  for (const c of findRoots((x) => evalAt(denExpr, x))) {
    const exact = exactDenominatorRoot(c, form.den);
    if (exact) {
      const point = numR(exact);
      const analysis = analysePoint(f, point);
      if (analysis.kind === 'infinite') {
        found.push({
          kind: 'vertical',
          equation: `x = ${formatExpr(point)}`,
          method: 'exact',
          steps: analysis.steps,
        });
      }
      continue;
    }
    const blowsUp = [-1, 1].some((side) => SIDE_STEPS.every((h) => Math.abs(evalAt(f, c + side * h)) > BLOW_UP));
    if (blowsUp) {
      found.push({
        kind: 'vertical',
        equation: `x = ${formatApprox(c)}`,
        method: 'numerical',
        steps: [`The denominator changes sign at x ≈ ${formatApprox(c)}, and f grows without bound on one side. This is numerical evidence.`],
      });
    }
  }
  return found;
}

function horizontalAndOblique(f: Expr): Asymptote[] {
  const found: Asymptote[] = [];
  const seen = new Set<string>();
  const signs: (1 | -1)[] = [1, -1];
  for (const sign of signs) {
    const target: Target = { kind: 'infinity', sign };
    const at = computeLimit(f, target, 'both');
    if (at.value?.kind === 'finite' && at.verdict === 'exists') {
      const equation = `y = ${valueText(at.value)}`;
      if (!seen.has(equation)) {
        seen.add(equation);
        found.push({ kind: 'horizontal', equation, method: at.value.exact ? 'exact' : 'numerical', steps: at.steps });
      }
      continue;
    }
    const slope = computeLimit(bin('/', f, X), target, 'both');
    if (slope.value?.kind !== 'finite' || slope.verdict !== 'exists' || Math.abs(slope.value.approx) < TOLERANCE) continue;
    const slopeValue = slope.value;
    if (!slopeValue.expr) continue;
    const intercept = computeLimit(bin('-', f, bin('*', slopeValue.expr, X)), target, 'both');
    if (intercept.value?.kind !== 'finite' || intercept.verdict !== 'exists') continue;
    const slopeText = valueText(slopeValue);
    const prefix = slopeText === '1' ? '' : slopeText === '-1' ? '-' : `${slopeText} `;
    const equation = `y = ${prefix}x + (${valueText(intercept.value)})`;
    if (seen.has(equation)) continue;
    seen.add(equation);
    const exact = slopeValue.exact && intercept.value.exact;
    found.push({ kind: 'oblique', equation, method: exact ? 'exact' : 'numerical', steps: [...slope.steps, ...intercept.steps] });
  }
  return found;
}

/** Vertical asymptotes come from denominator roots; horizontal and oblique ones from limits at ±∞. */
export function findAsymptotes(f: Expr): Asymptote[] {
  return [...verticalAsymptotes(f), ...horizontalAndOblique(f)];
}
