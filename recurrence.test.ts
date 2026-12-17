import { describe, expect, it } from 'vitest';
import { parseExpression } from '@/calculus/expr';
import { runRecurrence } from './recurrence';

const run = (source: string, x0: number) => runRecurrence(parseExpression(source), x0);

describe('recurrences with a single attracting fixed point', () => {
  it('converges to sqrt(2) with the Babylonian rule, fast', () => {
    const result = run('(x + 2/x)/2', 1);
    expect(result.outcome.kind).toBe('converges');
    if (result.outcome.kind === 'converges') {
      expect(result.outcome.limit).toBeCloseTo(Math.SQRT2, 14);
      expect(result.outcome.steps).toBeLessThan(10);
    }
    const attracting = result.fixedPoints.filter((point) => point.stability === 'attracting');
    expect(attracting.map((point) => point.x.toFixed(10))).toContain(Math.SQRT2.toFixed(10));
  });

  it('converges to the Dottie number for cos(x), a fixed point with |f′| < 1', () => {
    const result = run('cos(x)', 1);
    expect(result.outcome.kind).toBe('converges');
    if (result.outcome.kind === 'converges') expect(result.outcome.limit).toBeCloseTo(0.7390851332151607, 12);
    expect(result.fixedPoints).toHaveLength(1);
    expect(result.fixedPoints[0].stability).toBe('attracting');
    expect(Math.abs(result.fixedPoints[0].slope)).toBeCloseTo(Math.sin(0.7390851332151607), 10);
  });

  it('finds the golden ratio from 1 + 1/x and both fixed points', () => {
    const result = run('1 + 1/x', 1);
    expect(result.outcome.kind).toBe('converges');
    if (result.outcome.kind === 'converges') expect(result.outcome.limit).toBeCloseTo((1 + Math.sqrt(5)) / 2, 12);
    const points = result.fixedPoints.map((point) => point.x).sort((a, b) => a - b);
    expect(points).toHaveLength(2);
    expect(points[0]).toBeCloseTo((1 - Math.sqrt(5)) / 2, 10);
    expect(result.fixedPoints.find((point) => point.x < 0)?.stability).toBe('repelling');
  });
});

describe('recurrences that do not converge', () => {
  it('diverges for x*2', () => {
    expect(run('2*x', 1).outcome).toEqual({ kind: 'diverges', sign: 1 });
    expect(run('-2*x', 1).outcome.kind).toBe('diverges');
  });

  it('finds a period-2 cycle of the logistic map at r = 3.2', () => {
    const result = run('3.2*x*(1-x)', 0.4);
    expect(result.outcome.kind).toBe('cycles');
    if (result.outcome.kind === 'cycles') {
      expect(result.outcome.period).toBe(2);
      const sorted = [...result.outcome.cycle].sort((a, b) => a - b);
      expect(sorted[0]).toBeCloseTo(0.5130445095, 8);
      expect(sorted[1]).toBeCloseTo(0.7994554905, 8);
    }
    expect(result.fixedPoints.every((point) => point.stability !== 'attracting')).toBe(true);
  });

  it('finds a period-4 cycle at r = 3.5', () => {
    const result = run('3.5*x*(1-x)', 0.3);
    expect(result.outcome.kind).toBe('cycles');
    if (result.outcome.kind === 'cycles') expect(result.outcome.period).toBe(4);
  });

  it('calls the chaotic logistic map at r = 4 bounded, not convergent', () => {
    expect(run('4*x*(1-x)', 0.3).outcome.kind).toBe('bounded');
  });

  it('reports the step at which the rule leaves its domain', () => {
    const result = run('sqrt(x - 1)', 1.5);
    expect(result.outcome.kind).toBe('undefined');
  });

  it('flags slow convergence at a neutral fixed point', () => {
    const result = run('x - x^3', 0.5);
    expect(result.outcome.kind).toBe('converges');
    if (result.outcome.kind === 'converges') {
      expect(result.outcome.slow).toBe(true);
      expect(Math.abs(result.outcome.limit)).toBeLessThan(0.05);
    }
    expect(result.fixedPoints[0].stability).toBe('neutral');
  });
});

describe('derivatives', () => {
  it('reports the symbolic derivative when there is one', () => {
    expect(run('cos(x)', 1).derivativeText).toBe('−sin(x)');
  });
});
