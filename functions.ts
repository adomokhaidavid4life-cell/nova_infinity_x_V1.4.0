import { CalculusError } from '@/calculus/errors';
import { evalAt } from '@/calculus/evaluate';
import { parseExpression, type Expr } from '@/calculus/expr';
import { substituteParameters } from './parameters';

export interface CompiledFunction {
  readonly source: string;
  readonly expr: Expr;
  readonly evaluate: (x: number) => number;
}

/** Reads a typed function of x, accepting an optional "y =" prefix. */
export function compileGraphExpression(text: string): CompiledFunction {
  const source = text.trim().replace(/^y\s*=\s*/i, '');
  if (source === '') throw new CalculusError('Enter a function of x, such as x^2 - 1.', 'syntax');
  const expr = parseExpression(source);
  return { source, expr, evaluate: (x) => evalAt(expr, x) };
}

/** The formula as typed, without a leading "y =". */
export function formulaOf(text: string): string {
  return text.trim().replace(/^y\s*=\s*/i, '');
}

/** Compiles a formula whose letters a, b, c, … are parameters, for one setting of their values. */
export function compileWithParameters(template: string, values: Readonly<Record<string, number>>): CompiledFunction {
  return compileGraphExpression(substituteParameters(template, values));
}
