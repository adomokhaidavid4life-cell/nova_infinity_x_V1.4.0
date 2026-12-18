import { CalculusError } from './errors';
import { evalAt, isFiniteNumber } from './evaluate';
import { formatExpr } from './format';
import { bin, neg, num, type Expr } from './expr';
import { integrateIndefinite } from './integrate';
import { simplify, substitute } from './simplify';

const PANELS = 1000;
const CROSS_CHECK_TOLERANCE = 1e-5;

export type DefiniteResult =
  | { readonly kind: 'exact'; readonly value: Expr; readonly approx: number; readonly steps: readonly string[] }
  | { readonly kind: 'numerical'; readonly approx: number; readonly error: number; readonly steps: readonly string[] }
  | { readonly kind: 'failed'; readonly reason: string; readonly steps: readonly string[] };

/** Composite Simpson's rule; panels must be even. NaN when the integrand is undefined at a sample. */
function simpson(f: Expr, a: number, b: number, panels: number): number {
  const h = (b - a) / panels;
  let sum = evalAt(f, a) + evalAt(f, b);
  for (let i = 1; i < panels; i += 1) {
    sum += evalAt(f, a + i * h) * (i % 2 === 1 ? 4 : 2);
  }
  return (sum * h) / 3;
}

function integrateOrdered(f: Expr, lower: Expr, upper: Expr, a: number, b: number): DefiniteResult {
  const steps: string[] = [];
  if (!isFiniteNumber(evalAt(f, a)) || !isFiniteNumber(evalAt(f, b))) {
    return {
      kind: 'failed',
      reason: 'The function is undefined or unbounded at an endpoint, so this is an improper integral. Use the improper integral section.',
      steps,
    };
  }

  let antiderivative: Expr | null = null;
  try {
    const found = integrateIndefinite(f);
    antiderivative = found.expr;
    steps.push(`Find an antiderivative F(x) with F'(x) = ${formatExpr(f)}.`, ...found.steps);
  } catch (error) {
    if (!(error instanceof CalculusError)) throw error;
    steps.push('No exact antiderivative was found, so the value is estimated numerically.');
  }

  const numerical = (): DefiniteResult => {
    const coarse = simpson(f, a, b, PANELS);
    const fine = simpson(f, a, b, 2 * PANELS);
    if (!isFiniteNumber(coarse) || !isFiniteNumber(fine)) {
      return { kind: 'failed', reason: 'The function could not be sampled on this interval.', steps };
    }
    return {
      kind: 'numerical',
      approx: fine,
      error: Math.abs(fine - coarse) / 15,
      steps: [...steps, `Simpson's rule with ${2 * PANELS} subintervals. The error estimate compares it with ${PANELS} subintervals. This is numerical evidence, not an exact value.`],
    };
  };

  if (!antiderivative) return numerical();

  const upperValue = evalAt(antiderivative, b);
  const lowerValue = evalAt(antiderivative, a);
  if (!isFiniteNumber(upperValue) || !isFiniteNumber(lowerValue)) return numerical();

  const value = simplify(bin('-', substitute(antiderivative, upper), substitute(antiderivative, lower)));
  const approx = upperValue - lowerValue;
  const check = simpson(f, a, b, 2 * PANELS);
  if (!isFiniteNumber(check) || Math.abs(check - approx) > CROSS_CHECK_TOLERANCE * (1 + Math.abs(approx))) {
    return { kind: 'failed', reason: 'The exact result did not match a numerical check, so no value is given.', steps };
  }
  steps.push(`Evaluate at the endpoints: F(${formatExpr(upper)}) − F(${formatExpr(lower)}).`);
  return { kind: 'exact', value, approx, steps };
}

/** Definite integral of f from lower to upper, exact when an antiderivative exists, otherwise labelled numerical. */
export function computeDefinite(f: Expr, lower: Expr, upper: Expr): DefiniteResult {
  const a = evalAt(lower, 0);
  const b = evalAt(upper, 0);
  if (!isFiniteNumber(a) || !isFiniteNumber(b)) {
    return { kind: 'failed', reason: 'The limits of integration must be finite numbers.', steps: [] };
  }
  if (a === b) return { kind: 'exact', value: num(0), approx: 0, steps: ['Equal limits give zero.'] };
  if (a < b) return integrateOrdered(f, lower, upper, a, b);

  const reversed = integrateOrdered(f, upper, lower, b, a);
  if (reversed.kind === 'failed') return reversed;
  if (reversed.kind === 'numerical') {
    return { ...reversed, approx: -reversed.approx, steps: ['Reversed limits flip the sign.', ...reversed.steps] };
  }
  return {
    kind: 'exact',
    value: simplify(neg(reversed.value)),
    approx: -reversed.approx,
    steps: ['Reversed limits flip the sign.', ...reversed.steps],
  };
}
