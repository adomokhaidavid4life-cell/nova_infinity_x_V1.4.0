import { NumericsError } from './errors';
import { formatNumber } from '@/math/format';
import { formatSmall } from './format';

export type RootFunction = (x: number) => number;
export type RootMethod = 'bisection' | 'newton' | 'secant';

export interface RootRow {
  readonly n: number;
  /** Bracket ends (bisection) or the previous iterate (secant). */
  readonly a: number | null;
  readonly b: number | null;
  readonly x: number;
  readonly fx: number;
  /** f′ at x for Newton's method, otherwise null. */
  readonly dfx: number | null;
  /** The next iterate, for Newton and secant. */
  readonly next: number | null;
  /** Bisection: half the bracket width, a guaranteed bound. Others: the size of the step taken. */
  readonly error: number;
}

export interface RootRun {
  readonly method: RootMethod;
  readonly converged: boolean;
  /** Best estimate of the root. */
  readonly root: number;
  readonly residual: number;
  /** A guaranteed bound for bisection, a step-size estimate for the other methods. */
  readonly error: number;
  readonly errorKind: 'bound' | 'estimate';
  readonly rows: readonly RootRow[];
  readonly reason: string;
}

const MACHINE_LIMIT = 1e15;
const num = formatNumber;

export function bisection(f: RootFunction, a: number, b: number, tolerance: number, maxIterations: number): RootRun {
  let low = Math.min(a, b);
  let high = Math.max(a, b);
  if (low === high) throw new NumericsError('The two ends of the bracket must be different numbers.');
  const fLow = f(low);
  const fHigh = f(high);
  if (!Number.isFinite(fLow) || !Number.isFinite(fHigh)) {
    throw new NumericsError(`f is undefined at ${!Number.isFinite(fLow) ? `a = ${num(low)}` : `b = ${num(high)}`}. Choose a bracket inside the domain of f.`);
  }
  if (fLow === 0 || fHigh === 0) {
    const root = fLow === 0 ? low : high;
    return { method: 'bisection', converged: true, root, residual: 0, error: 0, errorKind: 'bound', rows: [], reason: `f is exactly zero at the end of the bracket, x = ${num(root)}.` };
  }
  if (Math.sign(fLow) === Math.sign(fHigh)) {
    throw new NumericsError(
      `f(a) = ${num(fLow)} and f(b) = ${num(fHigh)} have the same sign, so the bracket is not guaranteed to contain a root. Choose a and b where f changes sign.`
    );
  }

  const scale = Math.max(Math.abs(fLow), Math.abs(fHigh));
  const rows: RootRow[] = [];
  let signLow = Math.sign(fLow);
  let last = { x: low, fx: fLow, error: high - low };
  let reason = `Reached the maximum of ${maxIterations} iterations.`;
  let converged = false;

  for (let n = 1; n <= maxIterations; n += 1) {
    const mid = low + (high - low) / 2;
    const fMid = f(mid);
    if (!Number.isFinite(fMid)) throw new NumericsError(`f is undefined at x = ${num(mid)}. The bracket contains a point where f is not defined.`);
    const halfWidth = (high - low) / 2;
    rows.push({ n, a: low, b: high, x: mid, fx: fMid, dfx: null, next: null, error: fMid === 0 ? 0 : halfWidth });
    last = { x: mid, fx: fMid, error: fMid === 0 ? 0 : halfWidth };
    if (fMid === 0) {
      converged = true;
      reason = `f is exactly zero at x = ${num(mid)}.`;
      break;
    }
    if (halfWidth <= tolerance) {
      converged = true;
      reason = `The bracket is narrower than ${formatSmall(2 * tolerance)}, so the midpoint is within ${formatSmall(tolerance)} of a root.`;
      break;
    }
    if (mid === low || mid === high) {
      converged = true;
      reason = 'The bracket cannot be narrowed further in double precision.';
      break;
    }
    if (Math.sign(fMid) === signLow) {
      low = mid;
      signLow = Math.sign(fMid);
    } else {
      high = mid;
    }
  }

  if (converged && Math.abs(last.fx) > scale) {
    return {
      method: 'bisection',
      converged: false,
      root: last.x,
      residual: Math.abs(last.fx),
      error: last.error,
      errorKind: 'bound',
      rows,
      reason: `|f| grows to ${formatSmall(Math.abs(last.fx))} at the final point, so the sign change comes from a pole or a jump in f, not from a root.`,
    };
  }
  return { method: 'bisection', converged, root: last.x, residual: Math.abs(last.fx), error: last.error, errorKind: 'bound', rows, reason };
}

export function newton(f: RootFunction, df: RootFunction, x0: number, tolerance: number, maxIterations: number): RootRun {
  const rows: RootRow[] = [];
  let x = x0;
  let reason = `Reached the maximum of ${maxIterations} iterations.`;
  let converged = false;
  let error = Number.POSITIVE_INFINITY;
  let root = x0;

  for (let n = 1; n <= maxIterations; n += 1) {
    const fx = f(x);
    if (!Number.isFinite(fx)) {
      reason = `f is undefined at x = ${num(x)}.`;
      break;
    }
    const dfx = df(x);
    if (!Number.isFinite(dfx) || dfx === 0) {
      rows.push({ n, a: null, b: null, x, fx, dfx: Number.isFinite(dfx) ? dfx : null, next: null, error: Number.NaN });
      reason = `f′(x) is ${dfx === 0 ? 'zero' : 'undefined'} at x = ${num(x)}, so the Newton step cannot be taken. Try a different starting value.`;
      root = x;
      break;
    }
    const step = fx / dfx;
    const next = x - step;
    error = Math.abs(step);
    rows.push({ n, a: null, b: null, x, fx, dfx, next, error });
    root = next;
    if (!Number.isFinite(next) || Math.abs(next) > MACHINE_LIMIT) {
      reason = 'The iterates are running off to infinity. Try a starting value closer to the root.';
      break;
    }
    if (error <= tolerance) {
      converged = true;
      reason = `The last step, ${formatSmall(error)}, is no larger than the tolerance ${formatSmall(tolerance)}.`;
      break;
    }
    if (rows.length >= 3 && Math.abs(next - rows[rows.length - 3].x) <= 1e-12 * (1 + Math.abs(next)) && Math.abs(next - x) > tolerance) {
      reason = 'The iterates are cycling between the same values and will not converge from this start.';
      break;
    }
    x = next;
  }

  const residual = Math.abs(f(root));
  return { method: 'newton', converged, root, residual: Number.isFinite(residual) ? residual : Number.NaN, error, errorKind: 'estimate', rows, reason };
}

export function secant(f: RootFunction, x0: number, x1: number, tolerance: number, maxIterations: number): RootRun {
  if (x0 === x1) throw new NumericsError('The two starting values must be different.');
  const rows: RootRow[] = [];
  let previous = x0;
  let current = x1;
  let fPrevious = f(previous);
  let fCurrent = f(current);
  if (!Number.isFinite(fPrevious) || !Number.isFinite(fCurrent)) {
    throw new NumericsError(`f is undefined at ${!Number.isFinite(fPrevious) ? `x0 = ${num(previous)}` : `x1 = ${num(current)}`}. Choose starting values inside the domain of f.`);
  }
  let reason = `Reached the maximum of ${maxIterations} iterations.`;
  let converged = false;
  let error = Number.POSITIVE_INFINITY;
  let root = current;

  for (let n = 1; n <= maxIterations; n += 1) {
    if (fCurrent === fPrevious) {
      rows.push({ n, a: previous, b: null, x: current, fx: fCurrent, dfx: null, next: null, error: Number.NaN });
      reason = `f(x) has the same value at both of the last two points (${num(fCurrent)}), so the secant line is horizontal. Try different starting values.`;
      root = current;
      break;
    }
    const next = current - (fCurrent * (current - previous)) / (fCurrent - fPrevious);
    error = Math.abs(next - current);
    rows.push({ n, a: previous, b: null, x: current, fx: fCurrent, dfx: null, next, error });
    root = next;
    if (!Number.isFinite(next) || Math.abs(next) > MACHINE_LIMIT) {
      reason = 'The iterates are running off to infinity. Try starting values closer to the root.';
      break;
    }
    if (error <= tolerance) {
      converged = true;
      reason = `The last step, ${formatSmall(error)}, is no larger than the tolerance ${formatSmall(tolerance)}.`;
      break;
    }
    const fNext = f(next);
    if (!Number.isFinite(fNext)) {
      reason = `f is undefined at x = ${num(next)}.`;
      break;
    }
    previous = current;
    fPrevious = fCurrent;
    current = next;
    fCurrent = fNext;
  }

  const residual = Math.abs(f(root));
  return { method: 'secant', converged, root, residual: Number.isFinite(residual) ? residual : Number.NaN, error, errorKind: 'estimate', rows, reason };
}
