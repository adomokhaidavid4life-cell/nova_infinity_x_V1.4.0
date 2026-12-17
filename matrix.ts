import { MathError } from '@/math/errors';
import { formatRational } from '@/math/format';
import type { Rational } from '@/math/rational';
import { ONE, ZERO, parseEntry, rAdd, rMul, rSub } from './entries';

export type Vector = Rational[];
export type Matrix = Rational[][];

export const MAX_DIMENSION = 8;

export const columnCount = (m: Matrix): number => m[0]?.length ?? 0;
export const shapeOf = (m: Matrix): string => `${m.length}×${columnCount(m)}`;

export function parseGrid(cells: readonly (readonly string[])[], name: string): Matrix {
  const rows = cells.length;
  const cols = cells[0]?.length ?? 0;
  if (rows === 0 || cols === 0) throw new MathError(`${name} needs at least one row and one column.`, 'syntax');
  if (rows > MAX_DIMENSION || cols > MAX_DIMENSION) {
    throw new MathError(`${name} can be at most ${MAX_DIMENSION} × ${MAX_DIMENSION}.`, 'syntax');
  }
  if (cells.some((row) => row.length !== cols)) {
    throw new MathError(`${name} must be rectangular: every row needs ${cols} entries.`, 'syntax');
  }
  return cells.map((row) => row.map((cell) => parseEntry(cell)));
}

export function parseVector(cells: readonly string[], name: string): Vector {
  if (cells.length === 0) throw new MathError(`${name} needs at least one entry.`, 'syntax');
  if (cells.length > MAX_DIMENSION) throw new MathError(`${name} can have at most ${MAX_DIMENSION} entries.`, 'syntax');
  return cells.map((cell) => parseEntry(cell));
}

export function identity(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? ONE : ZERO)));
}

export function requireSquare(m: Matrix, what: string): void {
  if (m.length !== columnCount(m)) {
    throw new MathError(`${what} needs a square matrix, but this one is ${shapeOf(m)}.`, 'domain');
  }
}

export function requireSameShape(a: Matrix, b: Matrix, what: string): void {
  if (shapeOf(a) !== shapeOf(b)) {
    throw new MathError(`${what} needs matrices of the same size, but A is ${shapeOf(a)} and B is ${shapeOf(b)}.`, 'domain');
  }
}

export function requireProduct(a: Matrix, b: Matrix): void {
  if (columnCount(a) !== b.length) {
    throw new MathError(
      `Cannot multiply A (${shapeOf(a)}) by B (${shapeOf(b)}): the number of columns of A must equal the number of rows of B.`,
      'domain'
    );
  }
}

export function add(a: Matrix, b: Matrix): Matrix {
  return a.map((row, i) => row.map((x, j) => rAdd(x, b[i]?.[j] ?? ZERO)));
}

export function subtract(a: Matrix, b: Matrix): Matrix {
  return a.map((row, i) => row.map((x, j) => rSub(x, b[i]?.[j] ?? ZERO)));
}

export function scale(k: Rational, a: Matrix): Matrix {
  return a.map((row) => row.map((x) => rMul(k, x)));
}

export function transpose(a: Matrix): Matrix {
  return Array.from({ length: columnCount(a) }, (_, j) => a.map((row) => row[j] ?? ZERO));
}

export function multiply(a: Matrix, b: Matrix): Matrix {
  const cols = columnCount(b);
  return a.map((row) =>
    Array.from({ length: cols }, (_, j) =>
      row.reduce((sum, x, k) => rAdd(sum, rMul(x, b[k]?.[j] ?? ZERO)), ZERO)
    )
  );
}

export function trace(a: Matrix): Rational {
  requireSquare(a, 'The trace');
  return a.reduce((sum, row, i) => rAdd(sum, row[i] ?? ZERO), ZERO);
}

export function equalMatrices(a: Matrix, b: Matrix): boolean {
  return shapeOf(a) === shapeOf(b) && a.every((row, i) => row.every((x, j) => x.numerator === (b[i]?.[j] ?? ZERO).numerator && x.denominator === (b[i]?.[j] ?? ZERO).denominator));
}

export function formatGrid(m: Matrix): string[][] {
  return m.map((row) => row.map((x) => formatRational(x)));
}
