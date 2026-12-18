import { formatNumber } from '@/math/format';
import { NumericsError } from './errors';

export type IntegrandFunction = (x: number) => number;
export type FixedRule = 'trapezoid' | 'simpson';

const MAX_EVALUATIONS = 4_000_000;

/** Evaluates f at x and refuses to continue when the value is not a finite number. */
export function checkedValue(f: IntegrandFunction, x: number): number {
  const value = f(x);
  if (!Number.isFinite(value)) {
    throw new NumericsError(
      `The integrand is undefined or infinite at x = ${formatNumber(x)}, so this rule cannot be applied here. Split the interval around the problem point, or use the improper integral section of the Calculus workspace.`
    );
  }
  return value;
}

/** Composite trapezoid rule with n panels. */
export function trapezoid(f: IntegrandFunction, a: number, b: number, n: number): number {
  const h = (b - a) / n;
  let sum = (checkedValue(f, a) + checkedValue(f, b)) / 2;
  for (let i = 1; i < n; i += 1) sum += checkedValue(f, a + i * h);
  return sum * h;
}

/** Composite Simpson rule; n must be even. */
export function simpson(f: IntegrandFunction, a: number, b: number, n: number): number {
  if (n % 2 !== 0) throw new NumericsError('Simpson’s rule needs an even number of panels.');
  const h = (b - a) / n;
  let sum = checkedValue(f, a) + checkedValue(f, b);
  for (let i = 1; i < n; i += 1) sum += checkedValue(f, a + i * h) * (i % 2 === 1 ? 4 : 2);
  return (sum * h) / 3;
}

export const RULE_ORDER: Record<FixedRule, number> = { trapezoid: 2, simpson: 4 };

export interface RefinementRow {
  readonly panels: number;
  readonly value: number;
  /** Change from the previous row, null for the first. */
  readonly change: number | null;
  /** Observed order of accuracy from three consecutive rows, null until it can be computed. */
  readonly order: number | null;
}

export interface FixedRuleRun {
  readonly rule: FixedRule;
  readonly panels: number;
  readonly value: number;
  /** Estimated error of `value`, from comparing with 2n panels (Richardson). */
  readonly errorEstimate: number;
  readonly refinement: readonly RefinementRow[];
  readonly evaluations: number;
}

/**
 * Applies a fixed rule with n panels and then with 2n, 4n, ... to show how the answer settles.
 * The error estimate for the n-panel value is |I(n) - I(2n)| * 2^p / (2^p - 1), where p is the rule's order.
 */
export function runFixedRule(rule: FixedRule, f: IntegrandFunction, a: number, b: number, n: number): FixedRuleRun {
  const apply = rule === 'trapezoid' ? trapezoid : simpson;
  const p = RULE_ORDER[rule];
  const levels: { panels: number; value: number }[] = [];
  let panels = n;
  let evaluations = 0;
  for (let level = 0; level < 6 && evaluations + panels < MAX_EVALUATIONS; level += 1) {
    levels.push({ panels, value: apply(f, a, b, panels) });
    evaluations += panels + 1;
    panels *= 2;
  }
  if (levels.length < 2) {
    throw new NumericsError('That many panels is too large to refine and check. Use fewer panels.');
  }
  const refinement: RefinementRow[] = levels.map((level, index) => {
    const change = index === 0 ? null : level.value - levels[index - 1].value;
    let order: number | null = null;
    if (index >= 2) {
      const previousChange = levels[index - 1].value - levels[index - 2].value;
      if (change !== null && previousChange !== 0 && change !== 0) order = Math.log2(Math.abs(previousChange / change));
    }
    return { panels: level.panels, value: level.value, change, order: order !== null && Number.isFinite(order) ? order : null };
  });
  const factor = 2 ** p / (2 ** p - 1);
  return {
    rule,
    panels: n,
    value: levels[0].value,
    errorEstimate: Math.abs(levels[0].value - levels[1].value) * factor,
    refinement,
    evaluations,
  };
}

export interface AdaptivePanel {
  readonly a: number;
  readonly b: number;
  readonly value: number;
  readonly depth: number;
}

export interface AdaptiveRun {
  readonly value: number;
  readonly errorEstimate: number;
  readonly panels: readonly AdaptivePanel[];
  readonly evaluations: number;
  /** True when some panel hit the depth limit before meeting its tolerance. */
  readonly depthLimited: boolean;
}

const MAX_DEPTH = 40;

/** Adaptive Simpson with the classical 15·ε acceptance test and Richardson correction. */
export function adaptiveSimpson(f: IntegrandFunction, a: number, b: number, tolerance: number): AdaptiveRun {
  const panels: AdaptivePanel[] = [];
  let evaluations = 0;
  let errorEstimate = 0;
  let depthLimited = false;

  const sample = (x: number): number => {
    evaluations += 1;
    if (evaluations > MAX_EVALUATIONS) {
      throw new NumericsError('The integrand needs too many subdivisions. It may have a singularity or be too irregular for this tolerance. Try a larger tolerance.');
    }
    return checkedValue(f, x);
  };

  const recurse = (left: number, right: number, fLeft: number, fMid: number, fRight: number, whole: number, epsilon: number, depth: number): void => {
    const mid = (left + right) / 2;
    const leftMid = (left + mid) / 2;
    const rightMid = (mid + right) / 2;
    const fLeftMid = sample(leftMid);
    const fRightMid = sample(rightMid);
    const leftHalf = ((mid - left) / 6) * (fLeft + 4 * fLeftMid + fMid);
    const rightHalf = ((right - mid) / 6) * (fMid + 4 * fRightMid + fRight);
    const delta = leftHalf + rightHalf - whole;
    if (Math.abs(delta) <= 15 * epsilon || depth >= MAX_DEPTH) {
      if (depth >= MAX_DEPTH && Math.abs(delta) > 15 * epsilon) depthLimited = true;
      panels.push({ a: left, b: right, value: leftHalf + rightHalf + delta / 15, depth });
      errorEstimate += Math.abs(delta) / 15;
      return;
    }
    recurse(left, mid, fLeft, fLeftMid, fMid, leftHalf, epsilon / 2, depth + 1);
    recurse(mid, right, fMid, fRightMid, fRight, rightHalf, epsilon / 2, depth + 1);
  };

  const fA = sample(a);
  const fB = sample(b);
  const fM = sample((a + b) / 2);
  recurse(a, b, fA, fM, fB, ((b - a) / 6) * (fA + 4 * fM + fB), tolerance, 0);
  const value = panels.reduce((total, panel) => total + panel.value, 0);
  return { value, errorEstimate, panels, evaluations, depthLimited };
}

export interface RombergRun {
  /** table[k][j]: row k uses 2^k panels; column j has had j Richardson steps. */
  readonly table: readonly (readonly number[])[];
  readonly value: number;
  readonly errorEstimate: number;
  readonly evaluations: number;
  readonly converged: boolean;
}

const MAX_ROMBERG_LEVELS = 12;

/** Romberg integration: trapezoid estimates with 1, 2, 4, ... panels, improved by Richardson extrapolation. */
export function romberg(f: IntegrandFunction, a: number, b: number, tolerance: number): RombergRun {
  const table: number[][] = [[((b - a) / 2) * (checkedValue(f, a) + checkedValue(f, b))]];
  let evaluations = 2;
  let converged = false;
  for (let k = 1; k <= MAX_ROMBERG_LEVELS; k += 1) {
    const h = (b - a) / 2 ** k;
    let sum = 0;
    for (let i = 1; i <= 2 ** (k - 1); i += 1) sum += checkedValue(f, a + (2 * i - 1) * h);
    evaluations += 2 ** (k - 1);
    const row = [table[k - 1][0] / 2 + h * sum];
    for (let j = 1; j <= k; j += 1) row.push(row[j - 1] + (row[j - 1] - table[k - 1][j - 1]) / (4 ** j - 1));
    table.push(row);
    if (k >= 2 && Math.abs(row[k] - table[k - 1][k - 1]) <= tolerance) {
      converged = true;
      break;
    }
  }
  const last = table.length - 1;
  const errorEstimate = last >= 1 ? Math.abs(table[last][last] - table[last - 1][last - 1]) : Number.POSITIVE_INFINITY;
  return { table, value: table[last][last], errorEstimate, evaluations, converged };
}
