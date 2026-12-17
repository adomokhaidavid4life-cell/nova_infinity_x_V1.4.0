import { evalAt } from '@/calculus/evaluate';
import { parseBound, parseExpression, type Expr } from '@/calculus/expr';
import { dependsOnX } from '@/calculus/simplify';
import { SeriesError } from './errors';

/** Reads the function f in aₙ₊₁ = f(aₙ), written in x, accepting an optional "f(x) =" prefix. */
export function parseRecurrence(text: string): Expr {
  const source = text.trim().replace(/^(?:f\s*\(\s*x\s*\)|y|a\s*\(\s*n\s*\+\s*1\s*\))\s*=\s*/i, '');
  if (source === '') throw new SeriesError('Enter the rule as a function of x, such as cos(x) or (x + 2/x)/2.');
  return parseExpression(source);
}

/** Reads a number or constant such as 1, -0.5, pi/4 or sqrt(2). */
export function parseNumber(text: string, label: string): number {
  if (text.trim() === '') throw new SeriesError(`Enter a value for ${label}.`);
  const expr = parseBound(text);
  if (dependsOnX(expr)) throw new SeriesError(`${label} must be a number such as 1.5 or pi/2.`);
  const value = evalAt(expr, 0);
  if (!Number.isFinite(value)) throw new SeriesError(`${label} is not a finite number.`);
  return value;
}

/** Reads a whole number between min and max. */
export function parseWhole(text: string, label: string, min: number, max: number): number {
  const trimmed = text.trim();
  const value = Number(trimmed);
  if (trimmed === '' || !Number.isInteger(value)) throw new SeriesError(`${label} must be a whole number.`);
  if (value < min || value > max) throw new SeriesError(`${label} must be between ${min} and ${max}.`);
  return value;
}
