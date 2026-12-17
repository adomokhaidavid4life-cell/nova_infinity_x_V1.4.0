import type { ResultLine } from '@/algebra/result';
import { formatRational } from '@/math/format';
import { MathError } from '@/math/errors';
import { formatComplexApprox } from '@/complex';
import { eigenvalues, characteristicPolynomial, eigenvectorBasis, matrixPower, polynomialText } from './spectral';
import { determinant, inverse, luDecomposition, solveSystem, eliminate } from './elimination';
import {
  add, columnCount, equalMatrices, formatGrid, identity, multiply, parseGrid, parseVector, requireProduct,
  requireSameShape, requireSquare, scale, shapeOf, subtract, trace, transpose, type Matrix, type Vector,
} from './matrix';
import { parseEntry, isZero } from './entries';
import { buildResult, type LinearHandler, type LinearInputs, type LinearResult, type MatrixBlock } from './types';

export type MatrixOperation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'scale'
  | 'transpose'
  | 'determinant'
  | 'inverse'
  | 'rank'
  | 'trace'
  | 'power'
  | 'echelon'
  | 'rref'
  | 'lu'
  | 'solve'
  | 'charpoly'
  | 'eigen';

export const MATRIX_LABELS: Record<MatrixOperation, string> = {
  add: 'Add',
  subtract: 'Subtract',
  multiply: 'Multiply',
  scale: 'Scalar multiply',
  transpose: 'Transpose',
  determinant: 'Determinant',
  inverse: 'Inverse',
  rank: 'Rank',
  trace: 'Trace',
  power: 'Matrix power',
  echelon: 'Gaussian elimination (echelon)',
  rref: 'Gauss–Jordan (reduced echelon)',
  lu: 'LU decomposition',
  solve: 'Solve Ax = b',
  charpoly: 'Characteristic polynomial',
  eigen: 'Eigenvalues and eigenvectors',
};

const MAX_POWER = 50;

const block = (label: string, m: Matrix): MatrixBlock => ({ label, rows: formatGrid(m) });
const exactLine = (label: string, value: string): ResultLine => ({ label, value, tone: 'exact' });
const infoLine = (label: string, value: string): ResultLine => ({ label, value, tone: 'info' });
const sizeLine = (m: Matrix): ResultLine => exactLine('Size', shapeOf(m));

function parseA(inputs: LinearInputs): Matrix {
  return parseGrid(inputs.A, 'Matrix A');
}

function parseB(inputs: LinearInputs): Matrix {
  return parseGrid(inputs.B, 'Matrix B');
}

function parseExponent(text: string): number {
  const value = parseEntry(text);
  if (value.denominator !== 1n || (value.numerator < 0n ? -value.numerator : value.numerator) > BigInt(MAX_POWER)) {
    throw new MathError(`The exponent must be a whole number from −${MAX_POWER} to ${MAX_POWER}.`, 'domain');
  }
  return Number(value.numerator);
}

function runAdd(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const b = parseB(inputs);
  requireSameShape(a, b, 'Addition');
  const sum = add(a, b);
  return buildResult('A + B', {
    lines: [sizeLine(sum)],
    blocks: [block('A', a), block('B', b), block('A + B', sum)],
    steps: ['Add the entries that sit in the same row and column.'],
  });
}

function runSubtract(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const b = parseB(inputs);
  requireSameShape(a, b, 'Subtraction');
  const difference = subtract(a, b);
  return buildResult('A − B', {
    lines: [sizeLine(difference)],
    blocks: [block('A', a), block('B', b), block('A − B', difference)],
    steps: ['Subtract the entries that sit in the same row and column.'],
  });
}

function runMultiply(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const b = parseB(inputs);
  requireProduct(a, b);
  const product = multiply(a, b);
  return buildResult('AB', {
    lines: [sizeLine(product)],
    blocks: [block('A', a), block('B', b), block('AB', product)],
    steps: ['Entry (i, j) of AB is the dot product of row i of A with column j of B.'],
    notes: ['Matrix multiplication is not commutative in general, so AB and BA can differ.'],
  });
}

function runScale(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const k = parseEntry(inputs.scalar);
  const result = scale(k, a);
  return buildResult(`${formatRational(k)} · A`, {
    blocks: [block('A', a), block(`${formatRational(k)}·A`, result)],
    steps: [`Multiply every entry of A by ${formatRational(k)}.`],
  });
}

function runTranspose(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const result = transpose(a);
  return buildResult('Aᵀ', {
    lines: [sizeLine(result)],
    blocks: [block('A', a), block('Aᵀ', result)],
    steps: ['Rows of A become columns of Aᵀ, so entry (i, j) of Aᵀ equals entry (j, i) of A.'],
  });
}

function runDeterminant(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  requireSquare(a, 'The determinant');
  const result = determinant(a);
  return buildResult('det(A)', {
    lines: [exactLine('det(A)', formatRational(result.value))],
    blocks: [block('A', a)],
    steps: result.steps,
    notes: isZero(result.value) ? ['The determinant is 0, so A is singular: it has no inverse.'] : [],
  });
}

function runInverse(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  requireSquare(a, 'The inverse');
  const result = inverse(a);
  if (!result.inverse) {
    return buildResult('A⁻¹', {
      lines: [infoLine('Inverse', `Does not exist. Rank ${result.rank} is less than ${a.length}, so A is singular.`)],
      blocks: [block('A', a)],
      steps: result.steps,
    });
  }
  const check = multiply(a, result.inverse);
  return buildResult('A⁻¹', {
    lines: [exactLine('Inverse', 'Exists'), exactLine('Check A·A⁻¹', equalMatrices(check, identity(a.length)) ? 'I (verified)' : 'Not I')],
    blocks: [block('A', a), block('A⁻¹', result.inverse)],
    steps: result.steps,
  });
}

function runRank(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const result = eliminate(a, false);
  return buildResult('Rank', {
    lines: [exactLine('Rank', `${result.pivots.length}`)],
    blocks: [block('A', a)],
    steps: result.steps,
    notes: [`A has ${columnCount(a)} columns, so its rank is at most ${Math.min(a.length, columnCount(a))}.`],
  });
}

function runTrace(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const sum = trace(a);
  return buildResult('tr(A)', {
    lines: [exactLine('tr(A)', formatRational(sum))],
    blocks: [block('A', a)],
    steps: [`Add the diagonal entries: ${a.map((row, i) => formatRational(row[i] ?? sum)).join(' + ')}.`],
  });
}

function runEchelon(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const result = eliminate(a, false);
  return buildResult('Row echelon form', {
    lines: [exactLine('Rank', `${result.pivots.length}`)],
    blocks: [block('A', a), block('Echelon form', result.matrix)],
    steps: result.steps,
  });
}

function runRref(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const result = eliminate(a, true);
  return buildResult('Reduced row echelon form', {
    lines: [exactLine('Rank', `${result.pivots.length}`), exactLine('Pivot columns', result.pivots.map((p) => p + 1).join(', ') || 'none')],
    blocks: [block('A', a), block('Reduced form', result.matrix)],
    steps: result.steps,
  });
}

function runPower(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  requireSquare(a, 'A matrix power');
  const k = parseExponent(inputs.exponent);
  const result = matrixPower(a, k);
  return buildResult(`A^${k}`, {
    lines: [sizeLine(result)],
    blocks: [block('A', a), block(`A^${k}`, result)],
    steps: [k < 0 ? `Negative powers use the inverse: A^${k} = (A⁻¹)^${-k}.` : `Multiply A by itself ${k} times.`],
  });
}

function runLu(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const result = luDecomposition(a);
  if (!result.supported) {
    return buildResult('LU decomposition', {
      lines: [infoLine('Status', 'Not supported for this matrix')],
      blocks: [block('A', a)],
      steps: result.steps,
      notes: ['This LU decomposition works without row swaps, so every pivot must be nonzero.'],
    });
  }
  const verified = equalMatrices(multiply(result.lower, result.upper), a);
  return buildResult('A = LU', {
    lines: [exactLine('Check L·U', verified ? 'Equals A (verified)' : 'Does not equal A')],
    blocks: [block('A', a), block('L (unit lower)', result.lower), block('U (upper)', result.upper)],
    steps: result.steps,
  });
}

function runSolve(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const rhs: Vector = parseVector(inputs.rhs, 'The right-hand side');
  if (rhs.length !== a.length) {
    throw new MathError(`The right-hand side needs ${a.length} entries, one for each equation.`, 'domain');
  }
  const solution = solveSystem(a, rhs);
  const rhsBlock = block('b', rhs.map((x) => [x]));
  if (solution.kind === 'inconsistent') {
    return buildResult('Solve Ax = b', {
      lines: [infoLine('Solutions', 'None: the system is inconsistent')],
      blocks: [block('A', a), rhsBlock],
      steps: solution.steps,
    });
  }
  if (solution.kind === 'unique') {
    return buildResult('Solve Ax = b', {
      lines: solution.solution.map((x, i) => exactLine(`x${i + 1}`, formatRational(x))),
      blocks: [block('A', a), rhsBlock, block('x', solution.solution.map((x) => [x]))],
      steps: solution.steps,
    });
  }
  return buildResult('Solve Ax = b', {
    lines: [infoLine('Solutions', 'Infinitely many'), exactLine('Free variables', `${solution.basis.length}`)],
    blocks: [
      block('A', a),
      rhsBlock,
      block('Particular solution', solution.particular.map((x) => [x])),
      ...solution.basis.map((v, i) => block(`Basis vector ${i + 1}`, v.map((x) => [x]))),
    ],
    steps: solution.steps,
    notes: ['Every solution is the particular solution plus any combination of the basis vectors.'],
  });
}

function runCharpoly(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  const coefficients = characteristicPolynomial(a);
  return buildResult('Characteristic polynomial', {
    lines: [exactLine('p(λ) = det(λI − A)', polynomialText(coefficients))],
    blocks: [block('A', a)],
    steps: ['Faddeev–LeVerrier method: M₀ = 0 and c₀ = 1. For k = 1 to n, Mₖ = A·Mₖ₋₁ + cₖ₋₁·I and cₖ = −tr(A·Mₖ)/k.'],
  });
}

function runEigen(inputs: LinearInputs): LinearResult {
  const a = parseA(inputs);
  requireSquare(a, 'Eigenvalues');
  const coefficients = characteristicPolynomial(a);
  const spectrum = eigenvalues(coefficients);
  const lines: ResultLine[] = [exactLine('Characteristic polynomial', polynomialText(coefficients))];
  const blocks: MatrixBlock[] = [block('A', a)];
  const seen = new Set<string>();

  spectrum.exact.forEach((lambda, i) => {
    lines.push(exactLine(`Eigenvalue ${i + 1}`, formatRational(lambda)));
    const key = formatRational(lambda);
    if (seen.has(key)) return;
    seen.add(key);
    eigenvectorBasis(a, lambda).forEach((vector, k) => {
      blocks.push(block(`Eigenvector for λ = ${key} (${k + 1})`, vector.map((x) => [x])));
    });
  });
  spectrum.approximate.forEach((root) => {
    lines.push({ label: 'Eigenvalue (approximate)', value: formatComplexApprox(root), tone: 'approx' });
  });

  return buildResult('Eigenvalues and eigenvectors', {
    lines,
    blocks,
    steps: [
      'Find the roots of det(A − λI) = 0, which is the characteristic polynomial.',
      'For each rational eigenvalue λ, solve (A − λI)v = 0 exactly to get its eigenvectors.',
    ],
    notes:
      spectrum.approximate.length > 0
        ? ['Eigenvalues that are irrational or complex are approximate, and their eigenvectors are not computed.']
        : [],
  });
}

export const matrixHandlers: Record<MatrixOperation, LinearHandler> = {
  add: runAdd,
  subtract: runSubtract,
  multiply: runMultiply,
  scale: runScale,
  transpose: runTranspose,
  determinant: runDeterminant,
  inverse: runInverse,
  rank: runRank,
  trace: runTrace,
  power: runPower,
  echelon: runEchelon,
  rref: runRref,
  lu: runLu,
  solve: runSolve,
  charpoly: runCharpoly,
  eigen: runEigen,
};
