import type { ResultLine } from '@/algebra/result';
import type { Matrix, Vector } from './matrix';

export interface MatrixBlock {
  readonly label: string;
  readonly rows: readonly (readonly string[])[];
}

export interface PlotVector {
  readonly label: string;
  readonly components: readonly number[];
}

export interface LinearResult {
  readonly title: string;
  readonly lines: readonly ResultLine[];
  readonly steps: readonly string[];
  readonly notes: readonly string[];
  readonly blocks: readonly MatrixBlock[];
  readonly vectors: readonly PlotVector[];
}

export interface LinearInputs {
  A: string[][];
  B: string[][];
  u: string[];
  v: string[];
  scalar: string;
  exponent: string;
  rhs: string[];
}

export type LinearHandler = (inputs: LinearInputs) => LinearResult;

export function buildResult(title: string, parts: Partial<Omit<LinearResult, 'title'>> = {}): LinearResult {
  return { title, lines: [], steps: [], notes: [], blocks: [], vectors: [], ...parts };
}

export type { Matrix, Vector };
