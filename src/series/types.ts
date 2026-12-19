import type { ResultLine } from '@/algebra/result';
import type { PlotSpec, ResultTable } from '@/plot/types';

export type SeriesOperation = 'sequence' | 'series' | 'recurrence';

export const SERIES_OPERATIONS: readonly SeriesOperation[] = ['sequence', 'series', 'recurrence'];

export const SERIES_LABELS: Record<SeriesOperation, string> = {
  sequence: 'Sequence',
  series: 'Series',
  recurrence: 'Recurrence',
};

export interface SeriesInputs {
  /** aₙ as a formula in n, for the sequence and series operations. */
  readonly term: string;
  readonly start: string;
  readonly count: string;
  /** f in aₙ₊₁ = f(aₙ), written in x. */
  readonly recurrence: string;
  readonly initial: string;
}

export interface SeriesResult {
  readonly title: string;
  readonly lines: readonly ResultLine[];
  readonly steps: readonly string[];
  readonly notes: readonly string[];
  readonly table: ResultTable | null;
  readonly plots: readonly PlotSpec[];
}
