import { evalAt } from '@/calculus/evaluate';
import { parseBound, parseExpression, type Expr } from '@/calculus/expr';
import { dependsOnX } from '@/calculus/simplify';
import { NumericsError } from './errors';

/** Reads a function of x, accepting an optional "y =" or "f(x) =" prefix. */
export function parseFunction(text: string): Expr {
  const source = text.trim().replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '');
  if (source === '') throw new NumericsError('Enter a function of x, such as x^2 - 2.');
  return parseExpression(source);
}

/** Reads a number or constant expression such as 1.5, -2, pi/2 or sqrt(2). */
export function parseConstant(text: string, label: string): { expr: Expr; value: number } {
  if (text.trim() === '') throw new NumericsError(`Enter a value for ${label}.`);
  const expr = parseBound(text);
  if (dependsOnX(expr)) throw new NumericsError(`${label} must be a number such as 1.5 or pi/2, not an expression in x.`);
  const value = evalAt(expr, 0);
  if (!Number.isFinite(value)) throw new NumericsError(`${label} is not a finite number.`);
  return { expr, value };
}

/** Reads a tolerance such as 1e-8 or 0.0001. */
export function parseTolerance(text: string): number {
  const trimmed = text.trim();
  if (trimmed === '') throw new NumericsError('Enter a tolerance such as 1e-8.');
  const value = Number(trimmed);
  if (!Number.isFinite(value)) throw new NumericsError('The tolerance must be a number such as 1e-8 or 0.0001.');
  if (value < 1e-15 || value > 1) throw new NumericsError('The tolerance must be between 1e-15 and 1.');
  return value;
}

/** Reads a whole number between min and max. */
export function parseCount(text: string, label: string, min: number, max: number): number {
  const trimmed = text.trim();
  const value = Number(trimmed);
  if (trimmed === '' || !Number.isInteger(value)) throw new NumericsError(`${label} must be a whole number.`);
  if (value < min || value > max) throw new NumericsError(`${label} must be between ${min} and ${max}.`);
  return value;
}
