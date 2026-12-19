import type { SeriesInputs, SeriesOperation } from '@/series';

export type SeriesField = 'term' | 'recurrence' | 'initial' | 'start' | 'count';

export const OPERATION_GROUPS: { label: string; operations: SeriesOperation[] }[] = [{ label: 'Explore', operations: ['sequence', 'series', 'recurrence'] }];

export const OPERATION_HINTS: Record<SeriesOperation, string> = {
  sequence: 'Lists the terms aₙ and finds the limit as n grows, exactly when the symbolic engine can, otherwise as a numerical estimate with an honest error bar.',
  series: 'Decides whether Σ aₙ converges, using the ratio, root, comparison, integral and alternating-series tests, then estimates the sum and looks for a closed form.',
  recurrence: 'Iterates aₙ₊₁ = f(aₙ), finds the fixed points of f and whether each attracts or repels, and draws the cobweb diagram.',
};

export const OPERATION_FIELDS: Record<SeriesOperation, SeriesField[]> = {
  sequence: ['term', 'start', 'count'],
  series: ['term', 'start', 'count'],
  recurrence: ['recurrence', 'initial', 'start', 'count'],
};

export const DEFAULT_OPERATION: SeriesOperation = 'series';

export const DEFAULT_INPUTS: SeriesInputs = {
  term: '1/n^2',
  start: '1',
  count: '10',
  recurrence: '(x + 2/x)/2',
  initial: '1',
};

export const FIELD_LABELS: Record<SeriesField, string> = {
  term: 'General term',
  recurrence: 'Recurrence rule',
  initial: 'First term',
  start: 'Start index',
  count: 'Terms to list',
};

export const FIELD_PLACEHOLDERS: Record<SeriesField, string> = {
  term: '(-1)^n / (2n + 1)',
  recurrence: 'cos(x)',
  initial: '1',
  start: '1',
  count: '10',
};

export const FIELD_HINTS: Partial<Record<SeriesField, string>> = {
  term: 'The formula for aₙ in terms of n. Use ^ for powers, ! for factorials, and sin cos tan exp ln sqrt abs. log is the natural logarithm. Write 1/(2n) with brackets for “one over 2n”.',
  recurrence: 'The rule aₙ₊₁ = f(aₙ), written as f in x, for example (x + 2/x)/2 or 3.2*x*(1 - x).',
};

export interface SeriesExample {
  readonly label: string;
  readonly values: Partial<SeriesInputs>;
}

export const OPERATION_EXAMPLES: Record<SeriesOperation, SeriesExample[]> = {
  sequence: [
    { label: '(1 + 1/n)ⁿ → e', values: { term: '(1+1/n)^n', start: '1' } },
    { label: '(−1)ⁿ (no limit)', values: { term: '(-1)^n', start: '1' } },
    { label: 'n/(n + 1)', values: { term: 'n/(n+1)', start: '1' } },
    { label: 'n!/nⁿ', values: { term: 'n!/n^n', start: '1' } },
    { label: 'ln n (diverges)', values: { term: 'ln(n)', start: '1' } },
  ],
  series: [
    { label: '1/n² (Basel)', values: { term: '1/n^2', start: '1' } },
    { label: '(−1)ⁿ⁺¹/n', values: { term: '(-1)^(n+1)/n', start: '1' } },
    { label: '1/n! from 0', values: { term: '1/n!', start: '0' } },
    { label: '1/n (harmonic)', values: { term: '1/n', start: '1' } },
    { label: 'n/2ⁿ', values: { term: 'n/2^n', start: '1' } },
    { label: '1/(n(ln n)²) from 2', values: { term: '1/(n*ln(n)^2)', start: '2' } },
  ],
  recurrence: [
    { label: '√2 by (x + 2/x)/2', values: { recurrence: '(x + 2/x)/2', initial: '1' } },
    { label: 'cos x (Dottie number)', values: { recurrence: 'cos(x)', initial: '1' } },
    { label: '1 + 1/x (golden ratio)', values: { recurrence: '1 + 1/x', initial: '1' } },
    { label: 'logistic r = 3.2 (2-cycle)', values: { recurrence: '3.2*x*(1-x)', initial: '0.4' } },
    { label: 'logistic r = 4 (chaos)', values: { recurrence: '4*x*(1-x)', initial: '0.3' } },
  ],
};
