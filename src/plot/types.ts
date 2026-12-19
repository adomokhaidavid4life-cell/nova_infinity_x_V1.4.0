export interface PlotPoint {
  readonly x: number;
  readonly y: number;
}

export const PLOT_COLORS = {
  curve: '#38BDF8',
  accent: '#EDCB6B',
  violet: '#A78BFA',
  green: '#34D399',
  red: '#FB7185',
  muted: '#64748B',
} as const;

export type PlotLayer =
  /** One or more connected pieces, for example a function split at its poles. */
  | { readonly kind: 'line'; readonly segments: readonly (readonly PlotPoint[])[]; readonly color: string; readonly width?: number; readonly dash?: string }
  /** A closed polygon, used to shade areas. */
  | { readonly kind: 'fill'; readonly points: readonly PlotPoint[]; readonly color: string; readonly opacity: number }
  | { readonly kind: 'points'; readonly points: readonly PlotPoint[]; readonly color: string; readonly radius?: number }
  | { readonly kind: 'vline'; readonly x: number; readonly color: string; readonly dash?: string }
  | { readonly kind: 'hline'; readonly y: number; readonly color: string; readonly dash?: string };

export interface PlotLegendItem {
  readonly label: string;
  readonly color: string;
}

export interface PlotSpec {
  readonly title: string;
  readonly xLabel: string;
  readonly yLabel: string;
  readonly xMin: number;
  readonly xMax: number;
  readonly yMin: number;
  readonly yMax: number;
  readonly layers: readonly PlotLayer[];
  readonly legend: readonly PlotLegendItem[];
}

export interface ResultTable {
  readonly caption: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly footnote?: string;
}
