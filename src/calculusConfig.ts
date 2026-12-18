import type { ResultLine } from '@/algebra/result';

export type TabId = 'differentiate' | 'integrate' | 'definite' | 'limits' | 'behaviour' | 'improper';

export interface CalculusOutput {
  readonly title: string;
  readonly lines: readonly ResultLine[];
  readonly steps: readonly string[];
  readonly notes: readonly string[];
}

export type FieldId = 'expr' | 'lower' | 'upper' | 'point';

export interface CalculusValues {
  readonly expr: string;
  readonly lower: string;
  readonly upper: string;
  readonly point: string;
}

export interface CalculusExample {
  readonly label: string;
  readonly operation?: string;
  readonly values: Partial<CalculusValues>;
}

export interface OperationOption {
  readonly id: string;
  readonly label: string;
}

export interface TabConfig {
  readonly id: TabId;
  readonly label: string;
  readonly hint: string;
  readonly operations: readonly OperationOption[];
  readonly fieldsFor: (operation: string) => readonly FieldId[];
  readonly examples: readonly CalculusExample[];
}

export const FIELD_LABELS: Record<FieldId, { label: string; placeholder: string }> = {
  expr: { label: 'Function f(x)', placeholder: 'e.g. x^2 * sin(x)' },
  lower: { label: 'Lower limit a', placeholder: 'e.g. 0 or -inf' },
  upper: { label: 'Upper limit b', placeholder: 'e.g. pi or inf' },
  point: { label: 'Point x = c', placeholder: 'e.g. 2, pi or inf' },
};

export const EMPTY_VALUES: CalculusValues = { expr: '', lower: '', upper: '', point: '' };

const DIRECTIONS: readonly OperationOption[] = [
  { id: 'both', label: 'Two-sided' },
  { id: 'left', label: 'From the left' },
  { id: 'right', label: 'From the right' },
];

export const TABS: readonly TabConfig[] = [
  {
    id: 'differentiate',
    label: 'Differentiate',
    hint: 'Exact symbolic derivatives with the rules applied step by step.',
    operations: [
      { id: '1', label: 'First derivative' },
      { id: '2', label: 'Second derivative' },
      { id: '3', label: 'Third derivative' },
    ],
    fieldsFor: () => ['expr'],
    examples: [
      { label: 'Product rule', operation: '1', values: { expr: 'x^2 * sin(x)' } },
      { label: 'Chain rule', operation: '1', values: { expr: 'e^(3x^2 + 1)' } },
      { label: 'Quotient, twice', operation: '2', values: { expr: 'x / (x^2 + 1)' } },
    ],
  },
  {
    id: 'integrate',
    label: 'Integrate',
    hint: 'Indefinite integrals with the constant of integration. Each result is checked against the integrand before it is shown.',
    operations: [],
    fieldsFor: () => ['expr'],
    examples: [
      { label: 'Power rule', values: { expr: '3x^2 + 2x - 5' } },
      { label: 'Substitution', values: { expr: '2x * cos(x^2)' } },
      { label: 'By parts', values: { expr: 'x * e^x' } },
      { label: 'Reciprocal', values: { expr: '1 / x^2' } },
    ],
  },
  {
    id: 'definite',
    label: 'Definite',
    hint: 'Exact values from the antiderivative, cross-checked against Simpson’s rule. Otherwise the result is labelled as a numerical estimate.',
    operations: [],
    fieldsFor: () => ['expr', 'lower', 'upper'],
    examples: [
      { label: 'Polynomial area', values: { expr: 'x^2', lower: '0', upper: '3' } },
      { label: 'Sine hump', values: { expr: 'sin(x)', lower: '0', upper: 'pi' } },
      { label: 'Reversed limits', values: { expr: 'x^3 - x', lower: '2', upper: '-1' } },
    ],
  },
  {
    id: 'limits',
    label: 'Limits',
    hint: 'Exact limits by cancellation, limit laws and L’Hôpital’s rule. Numerical estimates are labelled as such.',
    operations: DIRECTIONS,
    fieldsFor: () => ['expr', 'point'],
    examples: [
      { label: 'Removable gap', operation: 'both', values: { expr: '(x^2 - 4) / (x - 2)', point: '2' } },
      { label: 'Sine over x', operation: 'both', values: { expr: 'sin(x) / x', point: '0' } },
      { label: 'Jump', operation: 'both', values: { expr: 'abs(x) / x', point: '0' } },
      { label: 'At infinity', operation: 'both', values: { expr: '(3x^2 + 1) / (x^2 - 4)', point: 'inf' } },
    ],
  },
  {
    id: 'behaviour',
    label: 'Behaviour',
    hint: 'Continuity at a point, asymptotes, and the shape of the graph. Shape results are numerical findings on [-50, 50], not proofs.',
    operations: [
      { id: 'continuity', label: 'Continuity at a point' },
      { id: 'asymptotes', label: 'Asymptotes' },
      { id: 'shape', label: 'Critical points and shape' },
    ],
    fieldsFor: (operation) => (operation === 'continuity' ? ['expr', 'point'] : ['expr']),
    examples: [
      { label: 'Removable point', operation: 'continuity', values: { expr: '(x^2 - 1) / (x - 1)', point: '1' } },
      { label: 'Rational asymptotes', operation: 'asymptotes', values: { expr: '(2x^2 + 1) / (x^2 - 1)' } },
      { label: 'Cubic shape', operation: 'shape', values: { expr: 'x^3 - 3x' } },
    ],
  },
  {
    id: 'improper',
    label: 'Improper',
    hint: 'Integrals over infinite ranges or through a singularity. A verdict is given only when every piece is settled.',
    operations: [],
    fieldsFor: () => ['expr', 'lower', 'upper'],
    examples: [
      { label: 'Convergent tail', values: { expr: '1 / x^2', lower: '1', upper: 'inf' } },
      { label: 'Divergent tail', values: { expr: '1 / x', lower: '1', upper: 'inf' } },
      { label: 'Singular endpoint', values: { expr: 'ln(x)', lower: '0', upper: '1' } },
    ],
  },
];

export const getTab = (id: TabId): TabConfig => TABS.find((tab) => tab.id === id) ?? TABS[0];
