/** Numerical scanning shared by the behaviour analysis. Its results are always labelled as numerical. */
export const SCAN_MIN = -50;
export const SCAN_MAX = 50;
const SCAN_STEPS = 10000;
const BISECTION_ROUNDS = 100;
const POLE_TOLERANCE = 1e-6;

function bisect(g: (x: number) => number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  const signA = Math.sign(g(a));
  for (let i = 0; i < BISECTION_ROUNDS; i += 1) {
    const mid = (a + b) / 2;
    const v = g(mid);
    if (v === 0) return mid;
    if (Math.sign(v) === signA) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}

/** Zeros of g on [lo, hi] found by sign changes; poles are rejected because g does not vanish there. */
export function findRoots(g: (x: number) => number, lo = SCAN_MIN, hi = SCAN_MAX): number[] {
  const step = (hi - lo) / SCAN_STEPS;
  const roots: number[] = [];
  let prevX = lo;
  let prev = g(lo);
  for (let i = 1; i <= SCAN_STEPS; i += 1) {
    const x = lo + i * step;
    const v = g(x);
    if (v === 0) {
      roots.push(x);
    } else if (Number.isFinite(prev) && Number.isFinite(v) && prev !== 0 && Math.sign(prev) !== Math.sign(v)) {
      const root = bisect(g, prevX, x);
      if (Math.abs(g(root)) < POLE_TOLERANCE) roots.push(root);
    }
    prevX = x;
    prev = v;
  }
  return roots;
}

export interface Span {
  readonly from: number;
  readonly to: number;
  readonly positive: boolean;
}

/** Splits [SCAN_MIN, SCAN_MAX] at the breakpoints and reports the sign of g on each piece. Pieces are not merged across poles. */
export function signSpans(breakpoints: readonly number[], g: (x: number) => number, poles: readonly number[] = []): Span[] {
  const cuts = [SCAN_MIN, ...[...breakpoints, ...poles].filter((x) => x > SCAN_MIN && x < SCAN_MAX).sort((a, b) => a - b), SCAN_MAX];
  const spans: Span[] = [];
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const from = cuts[i];
    const to = cuts[i + 1];
    const v = g((from + to) / 2);
    if (!Number.isFinite(v) || v === 0 || to <= from) continue;
    const positive = v > 0;
    const last = spans[spans.length - 1];
    if (last && last.to === from && last.positive === positive && !poles.includes(from)) {
      spans[spans.length - 1] = { from: last.from, to, positive };
    } else {
      spans.push({ from, to, positive });
    }
  }
  return spans;
}

