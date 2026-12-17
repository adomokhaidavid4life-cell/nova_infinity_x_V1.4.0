import { describe, expect, it } from 'vitest';
import { parseExpression } from './expr';
import { analysePoint, findAsymptotes } from './continuity';
import { analyseShape } from './shape';

const point = (source: string) => analysePoint(parseExpression(source), parseExpression('0'));

describe('continuity classification', () => {
  it('reports a removable discontinuity where a factor cancels', () => {
    const result = analysePoint(parseExpression('(x^2-1)/(x-1)'), parseExpression('1'));
    expect(result.kind).toBe('removable');
    expect(result.summary).toContain('Removable');
  });

  it('reports continuity for a polynomial', () => {
    expect(analysePoint(parseExpression('x^2+1'), parseExpression('3')).kind).toBe('continuous');
  });

  it('reports an infinite discontinuity for 1/x^2 at 0', () => {
    expect(point('1/x^2').kind).toBe('infinite');
  });

  it('reports a jump for abs(x)/x at 0', () => {
    const result = analysePoint(parseExpression('abs(x)/x'), parseExpression('0'));
    expect(result.kind).toBe('jump');
    expect(result.summary).toContain('left limit');
  });
});

describe('asymptotes', () => {
  it('finds the vertical and horizontal asymptotes of 1/x', () => {
    const found = findAsymptotes(parseExpression('1/x'));
    expect(found.some((a) => a.kind === 'vertical' && a.equation === 'x = 0' && a.method === 'exact')).toBe(true);
    expect(found.some((a) => a.kind === 'horizontal' && a.equation === 'y = 0')).toBe(true);
  });

  it('finds an oblique asymptote for (x^2+1)/x', () => {
    const found = findAsymptotes(parseExpression('(x^2+1)/x'));
    expect(found.some((a) => a.kind === 'vertical' && a.equation === 'x = 0')).toBe(true);
    expect(found.some((a) => a.kind === 'oblique' && a.equation.startsWith('y = x'))).toBe(true);
  });

  it('gives a horizontal asymptote y = 0 for x/(x^2+1)', () => {
    const found = findAsymptotes(parseExpression('x/(x^2+1)'));
    expect(found.filter((a) => a.kind === 'vertical')).toHaveLength(0);
    expect(found.some((a) => a.kind === 'horizontal' && a.equation === 'y = 0')).toBe(true);
  });

  it('does not report a vertical asymptote for a removable factor', () => {
    const found = findAsymptotes(parseExpression('(x^2-1)/(x-1)'));
    expect(found.filter((a) => a.kind === 'vertical')).toHaveLength(0);
  });

  it('reports no asymptotes for a polynomial', () => {
    expect(findAsymptotes(parseExpression('x^2'))).toHaveLength(0);
  });
});

describe('critical points, extrema and monotonicity', () => {
  it('finds a minimum at 0 for x^2', () => {
    const shape = analyseShape(parseExpression('x^2'));
    expect(shape.criticalPoints[0]).toBeCloseTo(0, 6);
    expect(shape.extrema).toEqual([expect.objectContaining({ kind: 'minimum' })]);
    expect(shape.decreasing.some((s) => s.to === 0)).toBe(true);
    expect(shape.increasing.some((s) => s.from === 0)).toBe(true);
  });

  it('finds a maximum for -x^2', () => {
    const shape = analyseShape(parseExpression('-x^2'));
    expect(shape.extrema).toEqual([expect.objectContaining({ kind: 'maximum' })]);
  });

  it('finds the local maximum and minimum of x^3 - 3x', () => {
    const shape = analyseShape(parseExpression('x^3-3*x'));
    const maximum = shape.extrema.find((e) => e.kind === 'maximum');
    const minimum = shape.extrema.find((e) => e.kind === 'minimum');
    expect(maximum?.x).toBeCloseTo(-1, 6);
    expect(maximum?.y).toBeCloseTo(2, 8);
    expect(minimum?.x).toBeCloseTo(1, 6);
    expect(minimum?.y).toBeCloseTo(-2, 8);
  });

  it('reports 1/x as decreasing on both sides of its pole', () => {
    const shape = analyseShape(parseExpression('1/x'));
    expect(shape.increasing).toHaveLength(0);
    expect(shape.decreasing).toHaveLength(2);
    expect(shape.extrema).toHaveLength(0);
  });
});

describe('concavity and inflection points', () => {
  it('finds the inflection point of x^3 at 0', () => {
    const shape = analyseShape(parseExpression('x^3'));
    expect(shape.inflections).toHaveLength(1);
    expect(shape.inflections[0]).toBeCloseTo(0, 6);
    expect(shape.concaveDown.some((s) => s.to === 0)).toBe(true);
    expect(shape.concaveUp.some((s) => s.from === 0)).toBe(true);
  });

  it('has no inflection points for a parabola', () => {
    expect(analyseShape(parseExpression('x^2')).inflections).toHaveLength(0);
  });
});
