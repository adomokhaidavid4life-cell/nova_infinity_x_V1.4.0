import type { AlgebraOperation } from '@/algebra';

export interface AlgebraExample {
  readonly input: string;
  readonly substitutions?: string;
}

export const OPERATION_HINTS: Record<AlgebraOperation, string> = {
  simplify: 'Expands brackets, collects like terms and cancels common factors in fractions.',
  factor: 'Writes a polynomial as a product of factors over the rational numbers.',
  solve: 'Solves equations and inequalities. Separate several equations with ; to solve a system.',
  divide: 'Divides one polynomial by another and gives the quotient and remainder.',
  substitute: 'Replaces letters with numbers and evaluates the result exactly.',
};

export const OPERATION_EXAMPLES: Record<AlgebraOperation, AlgebraExample[]> = {
  simplify: [{ input: '(x + 2)(x - 3)' }, { input: '3x^2 + 2x - x^2 + 5' }, { input: '(x^2 - 9)/(x - 3)' }],
  factor: [{ input: 'x^2 - 5x + 6' }, { input: '2x^3 - 8x' }, { input: 'x^4 - 16' }],
  solve: [{ input: '2x + 3 = 7' }, { input: 'x^2 - 5x + 6 = 0' }, { input: 'x^3 - 2x^2 - 5x + 6 = 0' }, { input: '2x + y = 5; x - y = 1' }, { input: '2x + 3 > 7' }],
  divide: [{ input: '(x^3 - 1)/(x - 1)' }, { input: '(x^2 + 1)/(x - 1)' }],
  substitute: [{ input: 'x^2 + 3x', substitutions: 'x = 2' }, { input: '(x + 1)/(x + 3)', substitutions: 'x = 1' }],
};
