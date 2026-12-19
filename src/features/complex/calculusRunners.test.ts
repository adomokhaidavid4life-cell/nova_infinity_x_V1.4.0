import { describe, expect, it } from 'vitest';
import { CalculusError } from '@/calculus/errors';
import { EMPTY_VALUES, type CalculusValues } from './calculusConfig';
import { runCalculus } from './calculusRunners';

const values = (partial: Partial<CalculusValues>): CalculusValues => ({ ...EMPTY_VALUES, ...partial });

describe('calculus runners', () => {
  it('differentiates to the requested order', () => {
    const first = runCalculus('differentiate', '1', values({ expr: 'x^3' }));
    expect(first.lines[0].label).toBe("f'(x)");
    expect(first.lines[0].tone).toBe('exact');
    const second = runCalculus('differentiate', '2', values({ expr: 'x^3' }));
    expect(second.title).toBe('Derivative of order 2');
    expect(second.lines[0].label).toBe("f''(x)");
  });

  it('adds the constant of integration to indefinite integrals', () => {
    const output = runCalculus('integrate', '', values({ expr: '2x' }));
    expect(output.lines[0].value.endsWith(' + C')).toBe(true);
  });

  it('reports an exact definite integral with a decimal check', () => {
    const output = runCalculus('definite', '', values({ expr: 'x^2', lower: '0', upper: '3' }));
    expect(output.lines[0]).toMatchObject({ label: 'Exact value', tone: 'exact' });
    expect(output.lines[1].value).toBe('9');
  });

  it('labels a numerical definite estimate as approximate', () => {
    const output = runCalculus('definite', '', values({ expr: 'e^(-x^2)', lower: '0', upper: '1' }));
    expect(output.lines[0].tone).toBe('approx');
    expect(output.lines[0].label).toBe('Numerical estimate');
  });

  it('rejects an empty function', () => {
    expect(() => runCalculus('integrate', '', values({ expr: '   ' }))).toThrow(CalculusError);
  });

  it('gives a convergent verdict for a finite-area improper integral', () => {
    const output = runCalculus('improper', '', values({ expr: '1 / x^2', lower: '1', upper: 'inf' }));
    expect(output.lines[0].value).toBe('Converges');
    expect(output.lines[1].value).toBe('1');
  });

  it('gives a divergent verdict for the harmonic tail', () => {
    const output = runCalculus('improper', '', values({ expr: '1 / x', lower: '1', upper: 'inf' }));
    expect(output.lines[0].value).toBe('Diverges');
  });

  it('reports a two-sided limit with the removable gap value', () => {
    const output = runCalculus('limits', 'both', values({ expr: '(x^2 - 4) / (x - 2)', point: '2' }));
    expect(output.lines[0]).toMatchObject({ label: 'Limit', value: '4', tone: 'exact' });
  });

  it('reports a limit that does not exist', () => {
    const output = runCalculus('limits', 'both', values({ expr: 'abs(x) / x', point: '0' }));
    expect(output.lines[0].value).toBe('Does not exist');
  });

  it('classifies a removable point of discontinuity', () => {
    const output = runCalculus('behaviour', 'continuity', values({ expr: '(x^2 - 1) / (x - 1)', point: '1' }));
    expect(output.lines[0].value).toBe('Removable discontinuity');
  });

  it('lists the vertical asymptotes of a rational function', () => {
    const output = runCalculus('behaviour', 'asymptotes', values({ expr: '1 / (x - 3)' }));
    expect(output.lines.some((line) => line.label === 'Vertical asymptote')).toBe(true);
  });

  it('finds the extremum of a cubic and labels it numerical', () => {
    const output = runCalculus('behaviour', 'shape', values({ expr: 'x^3 - 3x' }));
    const extrema = output.lines.find((line) => line.label === 'Extrema');
    expect(extrema?.value).toContain('minimum');
    expect(extrema?.tone).toBe('approx');
  });
});
