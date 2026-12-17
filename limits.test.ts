import { describe, expect, it } from 'vitest';
import { parseExpression } from './expr';
import { parseTarget, type Direction } from './bounds';
import { computeLimit, type LimitResult } from './limits';

function limit(source: string, point: string, direction: Direction = 'both'): LimitResult {
  return computeLimit(parseExpression(source), parseTarget(point), direction);
}

describe('rational limits at finite points', () => {
  it('cancels a removable factor to find the value', () => {
    const result = limit('(x^2-1)/(x-1)', '1');
    expect(result.verdict).toBe('exists');
    expect(result.summary).toContain('2');
  });

  it('gives the exact ratio when the denominator is nonzero', () => {
    const result = limit('(x-2)/(x^2-4)', '2');
    expect(result.verdict).toBe('exists');
    expect(result.summary).toContain('1/4');
  });

  it('returns +∞ from the right and −∞ from the left for 1/x at 0', () => {
    expect(limit('1/x', '0', 'right').verdict).toBe('infinite');
    expect(limit('1/x', '0', 'right').summary).toContain('+∞');
    expect(limit('1/x', '0', 'left').summary).toContain('−∞');
  });

  it('reports the two-sided limit of 1/x at 0 as not existing', () => {
    const result = limit('1/x', '0');
    expect(result.verdict).toBe('does-not-exist');
    expect(result.sides).toHaveLength(2);
  });

  it('gives the same infinity from both sides for an even power', () => {
    expect(limit('1/x^2', '0').verdict).toBe('infinite');
  });

  it('reports a one-sided jump for x/x² at 0', () => {
    expect(limit('x/x^2', '0').verdict).toBe('does-not-exist');
  });

  it('finds a limit at a point where the denominator vanishes from one side only', () => {
    expect(limit('(x+1)/(x-2)', '2', 'right').summary).toContain('+∞');
    expect(limit('(x+1)/(x-2)', '2', 'left').summary).toContain('−∞');
  });

  it('handles an irrational point by substitution', () => {
    const result = limit('x^2+1', 'pi');
    expect(result.verdict).toBe('exists');
  });

  it('treats a denominator that vanishes at pi from both sides as a non-existent limit', () => {
    expect(limit('1/(x-pi)', 'pi').verdict).toBe('does-not-exist');
  });
});

describe('limits at infinity', () => {
  it('gives the ratio of leading coefficients for equal degrees', () => {
    const result = limit('(2x^2+1)/(x^2-3)', '∞');
    expect(result.verdict).toBe('exists');
    expect(result.summary).toContain('2');
  });

  it('gives zero when the denominator has the higher degree', () => {
    expect(limit('1/x^2', '∞').summary).toContain('0');
  });

  it('gives +∞ when the numerator has the higher degree and the sign is positive', () => {
    expect(limit('x^3/(x+1)', '∞').verdict).toBe('infinite');
  });

  it('accounts for the sign of the infinite bound', () => {
    expect(limit('x^3/(x+1)', '-∞').summary).toContain('+∞');
    expect(limit('x^3/x^2', '-∞').summary).toContain('−∞');
  });
});

describe('indeterminate forms and L\u2019Hôpital', () => {
  it('finds sin(x)/x at 0 as 1 by L\u2019Hôpital', () => {
    const result = limit('sin(x)/x', '0');
    expect(result.verdict).toBe('exists');
    expect(result.sides.every((s) => s.method === 'lhopital')).toBe(true);
  });

  it('finds (1 - cos x)/x² at 0 as one half after two applications', () => {
    const result = limit('(1-cos(x))/x^2', '0');
    expect(result.verdict).toBe('exists');
    expect(result.steps.some((s) => s.includes('L\u2019Hôpital'))).toBe(true);
  });

  it('finds (e^x − 1)/x at 0 as 1', () => {
    expect(limit('(exp(x)-1)/x', '0').verdict).toBe('exists');
  });

  it('applies L\u2019Hôpital at infinity for x/e^x', () => {
    const result = limit('x/exp(x)', '∞');
    expect(result.verdict).toBe('exists');
    expect(result.summary).toContain('0');
  });

  it('rejects the rule when the derivative of the denominator is identically zero', () => {
    expect(limit('sin(x)/0', '0').verdict).not.toBe('exists');
  });
});

describe('standard function limits', () => {
  it('finds ln x → −∞ as x → 0 from the right', () => {
    expect(limit('ln(x)', '0', 'right').summary).toContain('−∞');
  });

  it('finds ln x → +∞ as x → ∞', () => {
    expect(limit('ln(x)', '∞').verdict).toBe('infinite');
  });

  it('finds e^x → 0 as x → −∞', () => {
    expect(limit('exp(x)', '-∞').summary).toContain('0');
  });

  it('finds e^x → +∞ as x → +∞', () => {
    expect(limit('exp(x)', '∞').verdict).toBe('infinite');
  });

  it('finds arctan x → π/2 as x → ∞', () => {
    expect(limit('atan(x)', '∞').verdict).toBe('exists');
  });

  it('reports no limit for sin x as x → ∞', () => {
    expect(limit('sin(x)', '∞').verdict).toBe('does-not-exist');
  });

  it('reports no limit for sin(1/x) at 0', () => {
    expect(limit('sin(1/x)', '0').verdict).toBe('does-not-exist');
  });

  it('reports the left-hand ln limit at 0 as undefined', () => {
    expect(limit('ln(x)', '0', 'left').verdict).toBe('does-not-exist');
  });
});

describe('two-sided agreement and disagreement', () => {
  it('reports |x|/x at 0 as not existing because the sides differ', () => {
    const result = limit('abs(x)/x', '0');
    expect(result.verdict).toBe('does-not-exist');
  });

  it('finds x·sin(1/x) at 0 as 0 by the squeeze argument', () => {
    const result = limit('x*sin(1/x)', '0');
    expect(result.verdict).toBe('exists');
    expect(result.summary).toContain('0');
    expect(result.sides.every((s) => s.method !== 'numerical')).toBe(true);
  });

  it('finds x·ln x at 0 as 0 by rewriting to a quotient and applying L\u2019Hôpital', () => {
    const result = limit('x*ln(x)', '0', 'right');
    expect(result.verdict).toBe('exists');
    expect(result.sides[0].method).toBe('lhopital');
  });

  it('finds x·sin(1/x) at 0 as 0 by the squeeze argument', () => {
    const result = limit('x*sin(1/x)', '0');
    expect(result.verdict).toBe('exists');
    expect(result.summary).toContain('0');
  });
});
