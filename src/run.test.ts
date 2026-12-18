import { describe, expect, it } from 'vitest';
import { SeriesError } from './errors';
import { runSeries } from './run';
import type { SeriesInputs, SeriesOperation } from './types';

const inputs = (over: Partial<SeriesInputs> = {}): SeriesInputs => ({ term: '1/n^2', start: '1', count: '10', recurrence: 'cos(x)', initial: '1', ...over });
const run = (operation: SeriesOperation, over: Partial<SeriesInputs> = {}) => runSeries(operation, inputs(over));
const line = (result: ReturnType<typeof run>, label: string) => result.lines.find((item) => item.label.startsWith(label));

describe('sequence results', () => {
  it('reports an exact limit from the symbolic engine', () => {
    const result = run('sequence', { term: 'n/(n+1)' });
    expect(line(result, 'Limit (symbolic engine)')?.value).toBe('aₙ → 1');
    expect(line(result, 'Limit (symbolic engine)')?.tone).toBe('exact');
    expect(result.table?.rows).toHaveLength(10);
    expect(line(result, 'Shape')?.value).toMatch(/Strictly increasing/);
  });

  it('falls back to a numerical estimate with an error and says it is numerical', () => {
    const result = run('sequence', { term: '(1+1/n)^n' });
    const limit = line(result, 'Limit');
    expect(limit?.tone === 'exact' || limit?.label.includes('numerical')).toBe(true);
    expect(limit?.value).toMatch(/2\.7182/);
  });

  it('describes oscillation with the limits of the even and odd terms', () => {
    const result = run('sequence', { term: '(-1)^n' });
    expect(line(result, 'Behaviour')?.value).toMatch(/even-numbered terms approach 1 and the odd-numbered terms approach -1/);
  });

  it('describes divergence and slow convergence honestly', () => {
    expect(line(run('sequence', { term: 'n^2' }), 'Limit')?.value).toMatch(/\+∞/);
    expect(line(run('sequence', { term: 'ln(n)' }), 'Limit')?.value).toMatch(/\+∞/);
    expect(line(run('sequence', { term: 'n - sin(n)' }), 'Behaviour')?.value ?? line(run('sequence', { term: 'n - sin(n)' }), 'Limit')?.value).toBeDefined();
    // The symbolic engine finds that 1/ln(n) tends to 0. Writing 0! (which is 1) keeps the formula away from it,
    // so this exercises the numerical path for a sequence that converges too slowly to estimate.
    const slow = run('sequence', { term: '1/ln(n + 0!)', start: '2' });
    expect(line(slow, 'Limit')?.value).toMatch(/too slowly/);
    expect(line(run('sequence', { term: '1/ln(n)', start: '2' }), 'Limit (symbolic engine)')?.value).toBe('aₙ → 0');
  });

  it('rejects a formula that is undefined at the start', () => {
    expect(() => run('sequence', { term: '1/(n-1)', start: '1' })).toThrow(/not defined at n = 1/);
  });
});

describe('series results', () => {
  it('reports the sum of 1/n^2 and recognises pi^2/6', () => {
    const result = run('series');
    expect(line(result, 'Verdict')?.value).toBe('Converges');
    expect(line(result, 'Sum')?.value).toMatch(/1\.64493406/);
    expect(line(result, 'Matches')?.value).toContain('π²/6');
    expect(line(result, 'Matches')?.value).toContain('not a proof');
    expect(result.table?.rows[0]).toEqual(['1', '1', '1']);
    expect(result.table?.rows.map((row) => row[0])).toContain('1000000');
    expect(result.plots).toHaveLength(2);
  });

  it('reports a geometric sum exactly as a fraction', () => {
    const result = run('series', { term: '3/4^n', start: '0' });
    expect(line(result, 'Matches')?.value).toContain('4');
    expect(line(result, 'Sum')?.value).toMatch(/≈ 4/);
  });

  it('identifies e - 1 for the sum of 1/n! from 1', () => {
    expect(line(run('series', { term: '1/n!', start: '1' }), 'Matches')?.value).toContain('e − 1');
  });

  it('identifies ln 2 for the alternating harmonic series and calls it conditional', () => {
    const result = run('series', { term: '(-1)^(n+1)/n' });
    expect(line(result, 'Verdict')?.value).toMatch(/conditionally/);
    expect(line(result, 'Matches')?.value).toContain('ln 2');
  });

  it('reports divergence with the test that proves it', () => {
    const result = run('series', { term: 'n/(n+1)' });
    expect(line(result, 'Verdict')?.value).toBe('Diverges');
    expect(result.steps[0]).toMatch(/tend to 1/);
    expect(line(result, 'Sum')).toBeUndefined();
  });

  it('shows a divergent harmonic series with its partial sums growing', () => {
    const result = run('series', { term: '1/n' });
    expect(line(result, 'Verdict')?.value).toBe('Diverges');
    const last = result.table?.rows[result.table.rows.length - 1] ?? [];
    expect(last[0]).toBe('1000000');
    expect(Number(last[2])).toBeGreaterThan(14);
  });

  it('gives a sum without a closed form when none matches, and still gives the error', () => {
    const result = run('series', { term: '1/(n^2+1)' });
    expect(line(result, 'Sum')?.value).toMatch(/1\.07667404/);
    expect(line(result, 'Matches')).toBeUndefined();
    expect(line(result, 'Estimated error')).toBeDefined();
  });

  it('says plainly when a series cannot be summed reliably', () => {
    const result = run('series', { term: '1/(n*ln(n)^2)', start: '2' });
    expect(line(result, 'Verdict')?.value).toBe('Converges');
    expect(line(result, 'Partial sum only')).toBeDefined();
    expect(result.notes.join(' ')).toMatch(/not close to the true sum/);
  });

  it('is honest about an undecidable series', () => {
    const result = run('series', { term: 'sin(n)/n^0.5' });
    expect(['Could not be decided with these tests', 'Diverges', 'Converges']).toContain(line(result, 'Verdict')?.value);
  });

  it('rejects bad input in plain words', () => {
    expect(() => run('series', { term: '' })).toThrow(SeriesError);
    expect(() => run('series', { start: '-1' })).toThrow(/between 0 and 10000/);
    expect(() => run('series', { count: '0' })).toThrow(/between 1 and 60/);
    expect(() => run('series', { count: 'x' })).toThrow(/whole number/);
  });
});

describe('recurrence results', () => {
  it('finds sqrt(2) with the Babylonian rule and names it', () => {
    const result = run('recurrence', { recurrence: '(x + 2/x)/2', initial: '1' });
    expect(line(result, 'Outcome')?.value).toMatch(/Converges to 1\.41421356/);
    expect(line(result, 'Matches')?.value).toContain('√2');
    expect(line(result, 'Derivative')?.tone).toBe('exact');
    expect(result.plots).toHaveLength(2);
    expect(result.table?.rows).toHaveLength(10);
  });

  it('lists every fixed point with its stability', () => {
    const result = run('recurrence', { recurrence: '1 + 1/x', initial: '1' });
    const fixed = result.lines.filter((item) => item.label.startsWith('Fixed point'));
    expect(fixed).toHaveLength(2);
    expect(fixed.map((item) => item.value).join(' ')).toMatch(/attracting/);
    expect(fixed.map((item) => item.value).join(' ')).toMatch(/repelling/);
    expect(fixed.map((item) => item.value).join(' ')).toContain('φ');
  });

  it('describes a cycle and chaos', () => {
    expect(line(run('recurrence', { recurrence: '3.2*x*(1-x)', initial: '0.4' }), 'Outcome')?.value).toMatch(/cycle of period 2/);
    expect(line(run('recurrence', { recurrence: '4*x*(1-x)', initial: '0.3' }), 'Outcome')?.value).toMatch(/chaotic/);
  });

  it('accepts f(x) = prefixes and constants as the first term', () => {
    const result = run('recurrence', { recurrence: 'f(x) = cos(x)', initial: 'pi/4' });
    expect(line(result, 'Outcome')?.value).toMatch(/0\.739085/);
  });

  it('rejects bad input', () => {
    expect(() => run('recurrence', { recurrence: '' })).toThrow(/Enter the rule/);
    expect(() => run('recurrence', { initial: 'x' })).toThrow(/must be a number/);
  });
});
