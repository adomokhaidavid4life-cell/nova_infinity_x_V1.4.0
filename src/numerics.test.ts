import { describe, expect, it } from 'vitest';
import { evalAt } from '@/calculus/evaluate';
import { parseExpression } from '@/calculus/expr';
import { linearRate, observedOrder } from './convergence';
import { NumericsError } from './errors';
import { adaptiveSimpson, romberg, runFixedRule, simpson, trapezoid } from './quadrature';
import { bisection, newton, secant } from './roots';
import { runNumerics } from './run';
import type { NumericsInputs, NumericsOperation } from './types';

const fn = (source: string) => {
  const expr = parseExpression(source);
  return (x: number) => evalAt(expr, x);
};

const inputs = (over: Partial<NumericsInputs> = {}): NumericsInputs => ({
  f: 'x^2 - 2',
  a: '1',
  b: '2',
  x0: '1',
  x1: '2',
  tolerance: '1e-10',
  maxIterations: '100',
  panels: '8',
  ...over,
});

const run = (operation: NumericsOperation, over: Partial<NumericsInputs> = {}) => runNumerics(operation, inputs(over));
const line = (result: ReturnType<typeof run>, label: string) => result.lines.find((item) => item.label.startsWith(label));

describe('observed order of convergence', () => {
  it('recognises quadratic, linear and superlinear error sequences', () => {
    expect(observedOrder([1e-1, 1e-2, 1e-4])).toBeCloseTo(2, 6);
    expect(observedOrder([1e-1, 1e-2, 1e-3])).toBeCloseTo(1, 6);
    expect(observedOrder([0.5, 0.25, 0.125, 0.0625])).toBeCloseTo(1, 6);
  });

  it('ignores errors at the floating-point noise floor', () => {
    expect(observedOrder([1e-1, 1e-2, 1e-4, 1e-8, 1e-16])).toBeCloseTo(2, 6);
  });

  it('gives null when there is too little clean data or the errors do not shrink', () => {
    expect(observedOrder([1e-1, 1e-2])).toBeNull();
    expect(observedOrder([1e-3, 1e-2, 1e-1])).toBeNull();
    expect(observedOrder([])).toBeNull();
  });

  it('measures the rate of a linearly convergent sequence', () => {
    expect(linearRate([1, 0.5, 0.25])).toBeCloseTo(0.5, 10);
    expect(linearRate([1])).toBeNull();
  });
});

describe('bisection', () => {
  it('finds sqrt(2) and reports a guaranteed bound no larger than the tolerance', () => {
    const result = bisection(fn('x^2 - 2'), 1, 2, 1e-10, 100);
    expect(result.converged).toBe(true);
    expect(Math.abs(result.root - Math.SQRT2)).toBeLessThanOrEqual(result.error);
    expect(result.error).toBeLessThanOrEqual(1e-10);
    expect(result.rows).toHaveLength(34);
    expect(result.errorKind).toBe('bound');
  });

  it('halves the bound every iteration', () => {
    const result = bisection(fn('x^2 - 2'), 1, 2, 1e-6, 100);
    result.rows.slice(1).forEach((row, index) => expect(row.error / result.rows[index].error).toBeCloseTo(0.5, 12));
  });

  it('accepts the bracket in either order', () => {
    expect(bisection(fn('x^2 - 2'), 2, 1, 1e-8, 100).root).toBeCloseTo(Math.SQRT2, 7);
  });

  it('returns immediately when an end of the bracket is exactly a root', () => {
    const result = bisection(fn('x'), 0, 1, 1e-8, 100);
    expect(result.converged).toBe(true);
    expect(result.root).toBe(0);
    expect(result.rows).toHaveLength(0);
  });

  it('refuses a bracket without a sign change', () => {
    expect(() => bisection(fn('x^2 + 1'), 0, 1, 1e-8, 100)).toThrow(NumericsError);
    expect(() => bisection(fn('x^2 + 1'), 0, 1, 1e-8, 100)).toThrow(/same sign/);
  });

  it('refuses an equal bracket and an undefined end point', () => {
    expect(() => bisection(fn('x'), 1, 1, 1e-8, 100)).toThrow(/different/);
    expect(() => bisection(fn('ln(x)'), -1, 2, 1e-8, 100)).toThrow(/undefined/);
  });

  it('does not report a pole as a root', () => {
    const result = bisection(fn('1/x'), -1, 2, 1e-10, 100);
    expect(result.converged).toBe(false);
    expect(result.reason).toMatch(/pole/);
  });

  it('reports a run that hits the iteration limit as not converged', () => {
    const result = bisection(fn('x^2 - 2'), 1, 2, 1e-15, 5);
    expect(result.converged).toBe(false);
    expect(result.rows).toHaveLength(5);
  });

  it('finds the root of cos(x) in radians', () => {
    expect(bisection(fn('cos(x)'), 1, 2, 1e-12, 100).root).toBeCloseTo(Math.PI / 2, 11);
  });
});

describe("Newton's method", () => {
  const df = fn('2*x');

  it('converges quadratically to sqrt(2)', () => {
    const result = newton(fn('x^2 - 2'), df, 1, 1e-12, 50);
    expect(result.converged).toBe(true);
    expect(result.root).toBeCloseTo(Math.SQRT2, 12);
    expect(result.rows.length).toBeLessThanOrEqual(6);
    expect(observedOrder(result.rows.map((row) => row.error))).toBeGreaterThan(1.8);
  });

  it('stops at a zero derivative with an explanation', () => {
    const result = newton(fn('x^2 - 2'), df, 0, 1e-10, 50);
    expect(result.converged).toBe(false);
    expect(result.reason).toMatch(/zero/);
  });

  it('detects divergence for atan(x) started at 2', () => {
    const result = newton(fn('atan(x)'), fn('1/(1+x^2)'), 2, 1e-10, 60);
    expect(result.converged).toBe(false);
  });

  it('can land on a different root depending on the start', () => {
    expect(newton(fn('x^2 - 2'), df, -1, 1e-12, 50).root).toBeCloseTo(-Math.SQRT2, 12);
  });
});

describe('secant method', () => {
  it('converges to sqrt(2) with order near the golden ratio', () => {
    const result = secant(fn('x^2 - 2'), 1, 2, 1e-12, 50);
    expect(result.converged).toBe(true);
    expect(result.root).toBeCloseTo(Math.SQRT2, 12);
    const order = observedOrder(result.rows.map((row) => row.error));
    expect(order).toBeGreaterThan(1.3);
    expect(order).toBeLessThan(1.9);
  });

  it('explains a horizontal secant', () => {
    const result = secant(fn('x^2'), -1, 1, 1e-10, 50);
    expect(result.converged).toBe(false);
    expect(result.reason).toMatch(/horizontal/);
  });

  it('refuses identical starting values', () => {
    expect(() => secant(fn('x'), 1, 1, 1e-10, 50)).toThrow(/different/);
  });
});

describe('fixed quadrature rules', () => {
  it('applies the trapezoid rule exactly as defined', () => {
    expect(trapezoid(fn('x^2'), 0, 1, 4)).toBeCloseTo(0.34375, 12);
    expect(trapezoid(fn('x'), 0, 2, 1)).toBeCloseTo(2, 12);
  });

  it('is exact for cubics with Simpson', () => {
    expect(simpson(fn('x^3'), 0, 1, 2)).toBeCloseTo(0.25, 12);
    expect(simpson(fn('x^2'), 0, 3, 2)).toBeCloseTo(9, 12);
  });

  it('refuses an odd number of Simpson panels', () => {
    expect(() => simpson(fn('x'), 0, 1, 3)).toThrow(/even/);
  });

  it('estimates the trapezoid error of x^2 on [0,1] with 4 panels as 1/96, which is exact for a quadratic', () => {
    const result = runFixedRule('trapezoid', fn('x^2'), 0, 1, 4);
    expect(result.errorEstimate).toBeCloseTo(1 / 96, 12);
    expect(result.value - 1 / 3).toBeCloseTo(1 / 96, 12);
  });

  it('shows observed order 2 for the trapezoid rule and 4 for Simpson on a smooth function', () => {
    const trap = runFixedRule('trapezoid', fn('exp(x)'), 0, 1, 8);
    expect(trap.refinement[2].order).toBeCloseTo(2, 1);
    const simp = runFixedRule('simpson', fn('exp(x)'), 0, 1, 8);
    expect(simp.refinement[2].order).toBeCloseTo(4, 1);
  });

  it('reaches the true value of the sine integral with Simpson', () => {
    expect(simpson(fn('sin(x)'), 0, Math.PI, 10)).toBeCloseTo(2.0001095173, 8);
  });

  it('refuses an integrand that is infinite at an end point', () => {
    expect(() => trapezoid(fn('1/x'), 0, 1, 4)).toThrow(/undefined or infinite/);
  });
});

describe('adaptive Simpson', () => {
  it('integrates sin over [0, pi] to the requested tolerance', () => {
    const result = adaptiveSimpson(fn('sin(x)'), 0, Math.PI, 1e-10);
    expect(Math.abs(result.value - 2)).toBeLessThan(1e-9);
    expect(result.errorEstimate).toBeLessThan(1e-9);
  });

  it('uses more panels where the function changes quickly', () => {
    const result = adaptiveSimpson(fn('exp(-50*x^2)'), -3, 3, 1e-8);
    expect(Math.abs(result.value - Math.sqrt(Math.PI / 50))).toBeLessThan(1e-7);
    const widths = result.panels.map((panel) => panel.b - panel.a);
    expect(Math.min(...widths)).toBeLessThan(Math.max(...widths) / 4);
  });

  it('handles an integrand with an infinite slope at an end point', () => {
    const result = adaptiveSimpson(fn('sqrt(x)'), 0, 1, 1e-8);
    expect(Math.abs(result.value - 2 / 3)).toBeLessThan(1e-6);
  });

  it('refuses a singular integrand', () => {
    expect(() => adaptiveSimpson(fn('1/x'), 0, 1, 1e-8)).toThrow(NumericsError);
  });

  it('panels tile the interval exactly', () => {
    const result = adaptiveSimpson(fn('x^3 - x'), -1, 2, 1e-9);
    expect(result.panels[0].a).toBe(-1);
    expect(result.panels[result.panels.length - 1].b).toBe(2);
    result.panels.slice(1).forEach((panel, index) => expect(panel.a).toBe(result.panels[index].b));
  });
});

describe('Romberg integration', () => {
  it('finds e - 1 to near machine precision', () => {
    const result = romberg(fn('exp(x)'), 0, 1, 1e-13);
    expect(result.converged).toBe(true);
    expect(Math.abs(result.value - (Math.E - 1))).toBeLessThan(1e-12);
  });

  it('is exact for a polynomial after a few levels', () => {
    const result = romberg(fn('x^2'), 0, 2, 1e-12);
    expect(result.value).toBeCloseTo(8 / 3, 12);
    expect(result.table.length).toBeLessThanOrEqual(4);
  });

  it('builds the table so that column 1 is Simpson and column 0 is the trapezoid rule', () => {
    const result = romberg(fn('sin(x)'), 0, Math.PI, 1e-12);
    expect(result.table[2][0]).toBeCloseTo(trapezoid(fn('sin(x)'), 0, Math.PI, 4), 12);
    expect(result.table[2][1]).toBeCloseTo(simpson(fn('sin(x)'), 0, Math.PI, 4), 12);
  });
});

describe('numerics results shown to the person', () => {
  it('reports bisection with a table, two plots and the predicted iteration count', () => {
    const result = run('bisection', { tolerance: '1e-6' });
    expect(line(result, 'Root estimate')?.value).toMatch(/^x ≈ 1\.4142/);
    expect(line(result, 'Error bound')?.value).toMatch(/≤/);
    expect(result.table?.columns).toHaveLength(6);
    expect(result.table?.rows).toHaveLength(20);
    expect(result.plots).toHaveLength(2);
    expect(result.steps.join(' ')).toContain('needs 20 steps');
  });

  it('reports Newton with the exact derivative and a quadratic order', () => {
    const result = run('newton', { x0: '1' });
    expect(line(result, 'Derivative used')?.value).toBe('f′(x) = 2·x');
    expect(line(result, 'Observed order')?.value).toMatch(/quadratic/);
    expect(line(result, 'Status')?.value).toBe('Converged');
  });

  it('flags a repeated root from the linear convergence of Newton', () => {
    const result = run('newton', { f: 'x^2 - 2*x + 1', x0: '2', tolerance: '1e-8' });
    expect(result.notes.join(' ')).toMatch(/repeated root/);
    expect(result.notes.join(' ')).toMatch(/multiplicity is roughly 2/);
  });

  it('reports a failed Newton run honestly', () => {
    const result = run('newton', { f: 'atan(x)', x0: '2', maxIterations: '60' });
    expect(line(result, 'Status')?.value).toBe('Did not converge');
    expect(line(result, 'Last iterate')).toBeDefined();
  });

  it('never shows an infinite error when no step could be taken', () => {
    for (const operation of ['newton', 'secant'] as const) {
      const result = run(operation, { f: '8', x0: '1', x1: '2' });
      expect(line(result, 'Status')?.value).toBe('Did not converge');
      expect(line(result, 'Estimated error')?.value).toMatch(/Not available/);
      expect(JSON.stringify(result.lines)).not.toMatch(/Infinity|NaN/);
    }
  });

  it('reports the secant method', () => {
    const result = run('secant');
    expect(line(result, 'Root estimate')?.value).toMatch(/^x ≈ 1\.4142/);
    expect(result.table?.columns[1]).toBe('xₙ₋₁');
  });

  it('compares trapezoid with the exact integral and lists the refinement', () => {
    const result = run('trapezoid', { f: 'x^2', a: '0', b: '1', panels: '4' });
    expect(line(result, 'Exact value')?.value).toBe('1/3');
    expect(line(result, 'Approximation')?.value).toMatch(/0\.34375/);
    expect(result.table?.rows[0][0]).toBe('4');
    expect(result.plots).toHaveLength(1);
  });

  it('reports Simpson, adaptive Simpson and Romberg with the exact value alongside', () => {
    for (const operation of ['simpson', 'adaptive', 'romberg'] as const) {
      const result = run(operation, { f: 'sin(x)', a: '0', b: 'pi', panels: '10', tolerance: '1e-10' });
      expect(line(result, 'Exact value')?.value).toBe('2');
      expect(line(result, 'Actual error')).toBeDefined();
    }
  });

  it('says so when no exact value is available', () => {
    const result = run('romberg', { f: 'exp(-x^2)', a: '0', b: '1' });
    expect(line(result, 'Exact value')).toBeUndefined();
    expect(result.notes.join(' ')).toMatch(/No exact antiderivative/);
  });

  it('reads constants such as pi in the limits', () => {
    const result = run('simpson', { f: 'cos(x)', a: '0', b: 'pi/2', panels: '16' });
    expect(line(result, 'Approximation')?.value).toMatch(/≈ 1\.0000/);
  });

  it('rejects bad input with a readable message', () => {
    expect(() => run('bisection', { f: '' })).toThrow(/Enter a function/);
    expect(() => run('bisection', { tolerance: 'abc' })).toThrow(/tolerance/);
    expect(() => run('bisection', { tolerance: '0' })).toThrow(/between/);
    expect(() => run('simpson', { panels: '7' })).toThrow(/even/);
    expect(() => run('simpson', { panels: '2.5' })).toThrow(/whole number/);
    expect(() => run('trapezoid', { a: '2', b: '1' })).toThrow(/smaller/);
    expect(() => run('newton', { x0: 'x' })).toThrow(/not an expression in x/);
    expect(() => run('bisection', { maxIterations: '0' })).toThrow(/between 1 and 200/);
  });
});
