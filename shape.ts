import { differentiate } from './differentiate';
import { evalAt } from './evaluate';
import type { Expr } from './expr';
import { formatExpr } from './format';
import { rationalForm } from './rational-function';
import { findRoots, signSpans, type Span } from './scan';
import { polynomialExpr, simplify } from './simplify';

const PROBE = 1e-6;

export interface Extremum {
  readonly x: number;
  readonly y: number;
  readonly kind: 'maximum' | 'minimum';
}

export interface ShapeReport {
  readonly derivative: string;
  readonly secondDerivative: string;
  readonly criticalPoints: readonly number[];
  readonly extrema: readonly Extremum[];
  readonly increasing: readonly Span[];
  readonly decreasing: readonly Span[];
  readonly inflections: readonly number[];
  readonly concaveUp: readonly Span[];
  readonly concaveDown: readonly Span[];
  readonly steps: readonly string[];
}

function poleCandidates(f: Expr): number[] {
  const form = rationalForm(f);
  if (!form) return [];
  const denExpr = polynomialExpr(form.den);
  return findRoots((x) => evalAt(denExpr, x));
}

/** Critical points, extrema, monotonicity and concavity, located numerically on [-50, 50]. */
export function analyseShape(f: Expr): ShapeReport {
  const first = differentiate(f).expr;
  const second = differentiate(first).expr;
  const d1 = (x: number) => evalAt(first, x);
  const d2 = (x: number) => evalAt(second, x);

  const criticalPoints = findRoots(d1);
  const poles = poleCandidates(f);
  const extrema: Extremum[] = [];
  for (const c of criticalPoints) {
    const y = evalAt(f, c);
    if (!Number.isFinite(y)) continue;
    const before = d1(c - PROBE);
    const after = d1(c + PROBE);
    if (before > 0 && after < 0) extrema.push({ x: c, y, kind: 'maximum' });
    if (before < 0 && after > 0) extrema.push({ x: c, y, kind: 'minimum' });
  }

  const inflections = findRoots(d2);
  const monotone = signSpans(criticalPoints, d1, poles);
  const curvature = signSpans(inflections, d2, poles);

  return {
    derivative: formatExpr(simplify(first)),
    secondDerivative: formatExpr(simplify(second)),
    criticalPoints,
    extrema,
    increasing: monotone.filter((s) => s.positive),
    decreasing: monotone.filter((s) => !s.positive),
    inflections,
    concaveUp: curvature.filter((s) => s.positive),
    concaveDown: curvature.filter((s) => !s.positive),
    steps: [
      `First derivative: ${formatExpr(simplify(first))}. Critical points are its zeros on [-50, 50].`,
      `Second derivative: ${formatExpr(simplify(second))}. Inflection points are its sign changes.`,
      'Locations are numerical (accurate to about 1e-12). Extrema are classified by the sign change of the first derivative.',
    ],
  };
}
