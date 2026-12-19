import type { TermFunction } from './term';

export const WINDOW = 10;
const DECADES = [10, 100, 1e3, 1e4, 1e5, 1e6];
const SCALES = [800, 600, 400, 300, 200, 150, 120, 100, 80, 60, 40, 30, 20, 12];

function usable(a: TermFunction, n: number, requireNonzero: boolean): boolean {
  for (let i = 0; i <= WINDOW + 1; i += 1) {
    const value = a(n + i);
    if (!Number.isFinite(value) || (requireNonzero && value === 0)) return false;
  }
  return true;
}

/**
 * Six values of n at which to study the terms, increasing.
 * Normally these are 10, 100, ..., 10^6. When the formula overflows or underflows at 10^6 (as n! or n/2^n do),
 * they double up to the largest scale where it can still be evaluated. Returns an empty list when no scale works.
 */
export function evaluationGrid(a: TermFunction, start: number, requireNonzero = false): number[] {
  if (usable(a, Math.max(1e6, start), requireNonzero)) return DECADES.map((n) => Math.max(n, start));
  for (const scale of SCALES) {
    if (scale > start + WINDOW && usable(a, scale, requireNonzero)) return [32, 16, 8, 4, 2, 1].map((k) => Math.max(start, Math.round(scale / k)));
  }
  return [];
}
