export type ResultTone = 'exact' | 'approx' | 'info';

export interface ResultLine {
  readonly label: string;
  readonly value: string;
  readonly tone: ResultTone;
}

export interface AlgebraResult {
  readonly title: string;
  readonly lines: readonly ResultLine[];
  readonly steps: readonly string[];
  readonly notes: readonly string[];
}
