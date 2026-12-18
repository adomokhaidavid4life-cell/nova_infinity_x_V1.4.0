import type { NumericsInputs, NumericsOperation } from '@/numerics';

export type NumericsField = 'f' | 'a' | 'b' | 'x0' | 'x1' | 'tolerance' | 'maxIterations' | 'panels';

export const OPERATION_GROUPS: { label: string; operations: NumericsOperation[] }[] = [
  { label: 'Root finding', operations: ['bisection', 'newton', 'secant'] },
  { label: 'Integration', operations: ['trapezoid', 'simpson', 'adaptive', 'romberg'] },
];

export const OPERATION_HINTS: Record<NumericsOperation, string> = {
  bisection: 'Needs a bracket [a, b] where f changes sign. It always converges, halving the uncertainty each step, and gives a guaranteed error bound.',
  newton: 'Follows tangent lines using the exact derivative from the symbolic engine. Converges quadratically near a simple root, but depends on the starting value.',
  secant: 'Like Newton’s method but without a derivative: it follows the line through the last two points. Needs two starting values.',
  trapezoid: 'Replaces the curve by straight lines over n panels. Error shrinks like 1/n², and the refinement table shows it.',
  simpson: 'Fits a parabola over each pair of panels, so it is exact for cubics and its error shrinks like 1/n⁴. n must be even.',
  adaptive: 'Adds panels only where f changes quickly, until the whole integral meets your tolerance. Good for peaks and sharp bends.',
  romberg: 'Extrapolates trapezoid estimates to cancel their error terms. For smooth f it reaches near machine precision in a few levels.',
};

export const OPERATION_FIELDS: Record<NumericsOperation, NumericsField[]> = {
  bisection: ['f', 'a', 'b', 'tolerance', 'maxIterations'],
  newton: ['f', 'x0', 'tolerance', 'maxIterations'],
  secant: ['f', 'x0', 'x1', 'tolerance', 'maxIterations'],
  trapezoid: ['f', 'a', 'b', 'panels'],
  simpson: ['f', 'a', 'b', 'panels'],
  adaptive: ['f', 'a', 'b', 'tolerance'],
  romberg: ['f', 'a', 'b', 'tolerance'],
};

export const DEFAULT_OPERATION: NumericsOperation = 'newton';

export const DEFAULT_INPUTS: NumericsInputs = {
  f: 'x^2 - 2',
  a: '1',
  b: '2',
  x0: '1',
  x1: '2',
  tolerance: '1e-10',
  maxIterations: '100',
  panels: '8',
};

const isIntegration = (operation: NumericsOperation): boolean => ['trapezoid', 'simpson', 'adaptive', 'romberg'].includes(operation);

export function fieldLabel(field: NumericsField, operation: NumericsOperation): string {
  switch (field) {
    case 'f':
      return 'Function';
    case 'a':
      return isIntegration(operation) ? 'Lower limit' : 'Bracket, left end';
    case 'b':
      return isIntegration(operation) ? 'Upper limit' : 'Bracket, right end';
    case 'x0':
      return operation === 'secant' ? 'First start' : 'Starting value';
    case 'x1':
      return 'Second start';
    case 'tolerance':
      return isIntegration(operation) ? 'Target error' : 'Tolerance';
    case 'maxIterations':
      return 'Maximum iterations';
    case 'panels':
      return operation === 'simpson' ? 'Panels (even)' : 'Panels';
  }
}

export const FIELD_PLACEHOLDERS: Record<NumericsField, string> = {
  f: 'x^2 - 2',
  a: '1 or pi/2',
  b: '2 or pi',
  x0: '1',
  x1: '2',
  tolerance: '1e-10',
  maxIterations: '100',
  panels: '8',
};

export const FUNCTION_HINT = 'A function of x, such as x^2 - 2. Use + - * / ^, brackets, sin cos tan exp ln sqrt abs, and the constants pi and e. Limits and starting values may be expressions such as pi/2.';

export interface NumericsExample {
  readonly label: string;
  readonly values: Partial<NumericsInputs>;
}

export const OPERATION_EXAMPLES: Record<NumericsOperation, NumericsExample[]> = {
  bisection: [
    { label: 'x³ − x − 2 on [1, 2]', values: { f: 'x^3 - x - 2', a: '1', b: '2' } },
    { label: 'cos x − x on [0, 1]', values: { f: 'cos(x) - x', a: '0', b: '1' } },
    { label: 'e^x − 3 on [0, 2]', values: { f: 'exp(x) - 3', a: '0', b: '2' } },
    { label: '1/x on [−1, 2] (a pole, not a root)', values: { f: '1/x', a: '-1', b: '2' } },
  ],
  newton: [
    { label: 'x² − 2 from 1', values: { f: 'x^2 - 2', x0: '1' } },
    { label: 'cos x − x from 1', values: { f: 'cos(x) - x', x0: '1' } },
    { label: '(x − 1)² from 2 (repeated root)', values: { f: 'x^2 - 2*x + 1', x0: '2' } },
    { label: 'arctan x from 2 (diverges)', values: { f: 'atan(x)', x0: '2' } },
  ],
  secant: [
    { label: 'x³ − x − 2 from 1, 2', values: { f: 'x^3 - x - 2', x0: '1', x1: '2' } },
    { label: 'e^x − 3 from 0, 2', values: { f: 'exp(x) - 3', x0: '0', x1: '2' } },
    { label: 'x² − 2 from 1, 2', values: { f: 'x^2 - 2', x0: '1', x1: '2' } },
  ],
  trapezoid: [
    { label: 'x² on [0, 1], n = 4', values: { f: 'x^2', a: '0', b: '1', panels: '4' } },
    { label: 'sin x on [0, π], n = 8', values: { f: 'sin(x)', a: '0', b: 'pi', panels: '8' } },
    { label: 'e^(−x²) on [0, 1], n = 10', values: { f: 'exp(-x^2)', a: '0', b: '1', panels: '10' } },
  ],
  simpson: [
    { label: 'sin x on [0, π], n = 10', values: { f: 'sin(x)', a: '0', b: 'pi', panels: '10' } },
    { label: '1/x on [1, e], n = 8', values: { f: '1/x', a: '1', b: 'e', panels: '8' } },
    { label: 'e^(−x²) on [0, 1], n = 10', values: { f: 'exp(-x^2)', a: '0', b: '1', panels: '10' } },
  ],
  adaptive: [
    { label: '√x on [0, 1]', values: { f: 'sqrt(x)', a: '0', b: '1', tolerance: '1e-8' } },
    { label: 'e^(−50x²) on [−3, 3]', values: { f: 'exp(-50*x^2)', a: '-3', b: '3', tolerance: '1e-8' } },
    { label: 'sin(1/x) on [0.05, 1]', values: { f: 'sin(1/x)', a: '0.05', b: '1', tolerance: '1e-6' } },
  ],
  romberg: [
    { label: 'e^x on [0, 1]', values: { f: 'exp(x)', a: '0', b: '1', tolerance: '1e-12' } },
    { label: '1/(1 + x²) on [0, 1] (= π/4)', values: { f: '1/(1+x^2)', a: '0', b: '1', tolerance: '1e-12' } },
    { label: 'sin x on [0, π]', values: { f: 'sin(x)', a: '0', b: 'pi', tolerance: '1e-12' } },
  ],
};
