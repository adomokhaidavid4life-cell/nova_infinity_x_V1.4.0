import { describe, expect, it } from 'vitest';
import { evalAt } from '@/calculus/evaluate';
import { parseExpression } from '@/calculus/expr';
import { adaptiveSimpson, romberg, runFixedRule } from './quadrature';
import { REFERENCE_INTEGRALS } from './references';

const rounding = (truth: number) => 1e-13 * Math.max(1, Math.abs(truth));

/** true error ÷ estimated error, or null when both are at rounding level and there is nothing to compare. */
function ratio(value: number, estimate: number, truth: number): number | null {
  const error = Math.abs(value - truth);
  if (error < rounding(truth) && estimate < rounding(truth)) return null;
  return error / Math.max(estimate, rounding(truth));
}

describe('integration error estimates against mpmath references', () => {
  const cases = REFERENCE_INTEGRALS.map(([source, a, b, truth]) => {
    const expr = parseExpression(source);
    return { source, a, b, truth, f: (x: number) => evalAt(expr, x) };
  });

  it('has enough integrals to mean something', () => {
    expect(cases.length).toBeGreaterThanOrEqual(50);
  });

  it.each([16, 64])('estimates the trapezoid and Simpson errors within a factor of 2 with %d panels', (panels) => {
    for (const rule of ['trapezoid', 'simpson'] as const) {
      for (const { source, a, b, truth, f } of cases) {
        const run = runFixedRule(rule, f, a, b, panels as number);
        const r = ratio(run.value, run.errorEstimate, truth);
        if (r !== null) expect(r, `${rule} ${panels} panels: ${source} on [${a}, ${b}]`).toBeLessThan(2);
      }
    }
  });

  it('reaches the requested accuracy with adaptive Simpson and never underestimates its error by more than 5%', () => {
    for (const { source, a, b, truth, f } of cases) {
      const run = adaptiveSimpson(f, a, b, 1e-9);
      expect(Math.abs(run.value - truth), source).toBeLessThan(1e-8 * Math.max(1, Math.abs(truth)));
      const r = ratio(run.value, run.errorEstimate, truth);
      if (r !== null) expect(r, source).toBeLessThan(1.05);
    }
  });

  it('reaches near machine precision with Romberg on smooth functions', () => {
    for (const { source, a, b, truth, f } of cases) {
      const run = romberg(f, a, b, 1e-12);
      expect(Math.abs(run.value - truth), source).toBeLessThan(1e-11 * Math.max(1, Math.abs(truth)));
      const r = ratio(run.value, run.errorEstimate, truth);
      if (r !== null) expect(r, source).toBeLessThan(1.05);
    }
  });
});
