import type { ResultLine } from '@/algebra/result';
import type { PlotSpec, ResultTable } from '@/plot/types';

export type NumericsOperation = 'bisection' | 'newton' | 'secant' | 'trapezoid' | 'simpson' | 'adaptive' | 'romberg';

export const NUMERICS_OPERATIONS: readonly NumericsOperation[] = ['bisection', 'newton', 'secant', 'trapezoid', 'simpson', 'adaptive', 'romberg'];

export const NUMERICS_LABELS: Record<NumericsOperation, string> = {
  bisection: 'Bisection',
  newton: 'Newton',
  secant: 'Secant',
  trapezoid: 'Trapezoid',
  simpson: 'Simpson',
  adaptive: 'Adaptive Simpson',
  romberg: 'Romberg',
};

export interface NumericsInputs {
  readonly f: string;
  readonly a: string;
  readonly b: string;
  readonly x0: string;
  readonly x1: string;
  readonly tolerance: string;
  readonly maxIterations: string;
  readonly panels: string;
}

export interface NumericsResult {
  readonly title: string;
  readonly lines: readonly ResultLine[];
  readonly steps: readonly string[];
  readonly notes: readonly string[];
  readonly table: ResultTable | null;
  readonly plots: readonly PlotSpec[];
}
