import { formatRational } from '@/math/format';
import type { Rational } from '@/math/rational';
import { ONE, ZERO, isOne, isZero, rDiv, rMul, rNeg, rSub } from './entries';
import { columnCount, identity, requireSquare, type Matrix, type Vector } from './matrix';

export interface Elimination {
  matrix: Matrix;
  pivots: number[];
  steps: string[];
}

const fraction = (x: Rational): string => (x.denominator === 1n ? formatRational(x) : `(${formatRational(x)})`);

function combineText(target: number, factor: Rational, pivot: number): string {
  const negative = factor.numerator < 0n;
  const magnitude = negative ? rNeg(factor) : factor;
  const coefficient = isOne(magnitude) ? '' : `${fraction(magnitude)}·`;
  return `Replace R${target + 1} with R${target + 1} ${negative ? '+' : '−'} ${coefficient}R${pivot + 1}.`;
}

export function eliminate(input: Matrix, normalize: boolean): Elimination {
  const m = input.map((row) => [...row]);
  const rowCount = m.length;
  const colCount = columnCount(m);
  const steps: string[] = [];
  const pivots: number[] = [];
  let pivotRow = 0;

  for (let col = 0; col < colCount && pivotRow < rowCount; col++) {
    let found = -1;
    for (let r = pivotRow; r < rowCount; r++) {
      if (!isZero(m[r]?.[col] ?? ZERO)) {
        found = r;
        break;
      }
    }
    if (found === -1) continue;

    if (found !== pivotRow) {
      [m[pivotRow], m[found]] = [m[found] ?? [], m[pivotRow] ?? []];
      steps.push(`Swap R${pivotRow + 1} and R${found + 1}.`);
    }

    const pivot = m[pivotRow]?.[col] ?? ZERO;
    if (normalize && !isOne(pivot)) {
      m[pivotRow] = (m[pivotRow] ?? []).map((x) => rDiv(x, pivot));
      steps.push(`Divide R${pivotRow + 1} by ${fraction(pivot)} to make the pivot 1.`);
    }

    const pivotValues = m[pivotRow] ?? [];
    for (let r = 0; r < rowCount; r++) {
      if (r === pivotRow || (!normalize && r < pivotRow)) continue;
      const current = m[r]?.[col] ?? ZERO;
      if (isZero(current)) continue;
      const factor = normalize ? current : rDiv(current, pivot);
      m[r] = (m[r] ?? []).map((x, j) => rSub(x, rMul(factor, pivotValues[j] ?? ZERO)));
      steps.push(combineText(r, factor, pivotRow));
    }

    pivots.push(col);
    pivotRow++;
  }

  return { matrix: m, pivots, steps };
}

export interface Determinant {
  value: Rational;
  steps: string[];
}

export function determinant(input: Matrix): Determinant {
  requireSquare(input, 'The determinant');
  const n = input.length;
  const m = input.map((row) => [...row]);
  const steps: string[] = [];
  let sign = 1;
  let product = ONE;

  for (let col = 0; col < n; col++) {
    let found = -1;
    for (let r = col; r < n; r++) {
      if (!isZero(m[r]?.[col] ?? ZERO)) {
        found = r;
        break;
      }
    }
    if (found === -1) {
      steps.push(`Column ${col + 1} is zero from the diagonal down, so the determinant is 0.`);
      return { value: ZERO, steps };
    }
    if (found !== col) {
      [m[col], m[found]] = [m[found] ?? [], m[col] ?? []];
      sign = -sign;
      steps.push(`Swap R${col + 1} and R${found + 1}; each swap flips the sign.`);
    }

    const pivot = m[col]?.[col] ?? ZERO;
    product = rMul(product, pivot);
    const pivotValues = m[col] ?? [];
    for (let r = col + 1; r < n; r++) {
      const current = m[r]?.[col] ?? ZERO;
      if (isZero(current)) continue;
      const factor = rDiv(current, pivot);
      m[r] = (m[r] ?? []).map((x, j) => rSub(x, rMul(factor, pivotValues[j] ?? ZERO)));
      steps.push(combineText(r, factor, col));
    }
  }

  const diagonal = m.map((row, i) => fraction(row[i] ?? ZERO));
  steps.push(`The triangular form has diagonal ${diagonal.join(', ')}.`);
  steps.push(`Determinant = ${sign < 0 ? '−' : ''}${diagonal.join(' × ')} = ${formatRational(sign < 0 ? rNeg(product) : product)}.`);
  return { value: sign < 0 ? rNeg(product) : product, steps };
}

export interface InverseResult {
  inverse: Matrix | null;
  rank: number;
  steps: string[];
}

export function inverse(a: Matrix): InverseResult {
  requireSquare(a, 'The inverse');
  const n = a.length;
  const augmented = a.map((row, i) => [...row, ...(identity(n)[i] ?? [])]);
  const result = eliminate(augmented, true);
  const rank = result.pivots.filter((p) => p < n).length;
  if (rank < n) return { inverse: null, rank, steps: result.steps };
  return { inverse: result.matrix.map((row) => row.slice(n)), rank, steps: result.steps };
}

export function nullspaceBasis(a: Matrix): Vector[] {
  const cols = columnCount(a);
  const result = eliminate(a, true);
  return basisFromPivots(result.matrix, result.pivots, cols);
}

function basisFromPivots(m: Matrix, pivots: readonly number[], cols: number): Vector[] {
  const free = Array.from({ length: cols }, (_, j) => j).filter((j) => !pivots.includes(j));
  return free.map((f) => {
    const vector: Vector = Array.from({ length: cols }, () => ZERO);
    vector[f] = ONE;
    pivots.forEach((pivotCol, k) => {
      vector[pivotCol] = rNeg(m[k]?.[f] ?? ZERO);
    });
    return vector;
  });
}

export type SystemSolution =
  | { kind: 'unique'; solution: Vector; steps: string[] }
  | { kind: 'infinite'; particular: Vector; basis: Vector[]; steps: string[] }
  | { kind: 'inconsistent'; steps: string[] };

export function solveSystem(a: Matrix, b: Vector): SystemSolution {
  const n = columnCount(a);
  const augmented = a.map((row, i) => [...row, b[i] ?? ZERO]);
  const result = eliminate(augmented, true);
  if (result.pivots.includes(n)) return { kind: 'inconsistent', steps: result.steps };

  const particular: Vector = Array.from({ length: n }, () => ZERO);
  result.pivots.forEach((pivotCol, k) => {
    particular[pivotCol] = result.matrix[k]?.[n] ?? ZERO;
  });
  const basis = basisFromPivots(result.matrix, result.pivots, n);
  if (basis.length === 0) return { kind: 'unique', solution: particular, steps: result.steps };
  return { kind: 'infinite', particular, basis, steps: result.steps };
}

export interface LuFactorization {
  supported: boolean;
  lower: Matrix;
  upper: Matrix;
  steps: string[];
}

export function luDecomposition(a: Matrix): LuFactorization {
  requireSquare(a, 'LU decomposition');
  const n = a.length;
  const lower = identity(n);
  const upper = a.map((row) => [...row]);
  const steps: string[] = [];

  for (let k = 0; k < n; k++) {
    const pivot = upper[k]?.[k] ?? ZERO;
    if (isZero(pivot)) {
      steps.push(`The pivot in row ${k + 1} is 0, so this factorization would need a row swap.`);
      return { supported: false, lower, upper, steps };
    }
    for (let r = k + 1; r < n; r++) {
      const current = upper[r]?.[k] ?? ZERO;
      if (isZero(current)) continue;
      const factor = rDiv(current, pivot);
      lower[r] = lower[r] ?? [];
      lower[r][k] = factor;
      const pivotValues = upper[k] ?? [];
      upper[r] = (upper[r] ?? []).map((x, j) => rSub(x, rMul(factor, pivotValues[j] ?? ZERO)));
      steps.push(`L(${r + 1}, ${k + 1}) = ${fraction(factor)}; Replace R${r + 1} with R${r + 1} − ${fraction(factor)}·R${k + 1}.`);
    }
  }
  return { supported: true, lower, upper, steps };
}
