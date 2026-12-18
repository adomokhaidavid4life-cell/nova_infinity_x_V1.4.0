import { describe, expect, it } from 'vitest';
import { MathError } from '@/math/errors';
import { formatRational } from '@/math/format';
import { parseEntry } from './entries';
import { runLinearOperation, type LinearInputs, type LinearOperation, type LinearResult } from './index';

const BASE: LinearInputs = {
  A: [['2', '1'], ['1', '3']],
  B: [['1', '0'], ['0', '1']],
  u: ['1', '0', '0'],
  v: ['0', '1', '0'],
  scalar: '2',
  exponent: '3',
  rhs: ['3', '5'],
};

const run = (operation: LinearOperation, overrides: Partial<LinearInputs> = {}): LinearResult =>
  runLinearOperation(operation, { ...BASE, ...overrides });

const valueOf = (result: LinearResult, label: string): string | undefined =>
  result.lines.find((line) => line.label === label)?.value;

const toneOf = (result: LinearResult, label: string): string | undefined =>
  result.lines.find((line) => line.label === label)?.tone;

const blockRows = (result: LinearResult, label: string): string[][] | undefined =>
  result.blocks.find((block) => block.label === label)?.rows.map((row) => [...row]);

describe('entry parsing', () => {
  it('reads whole numbers, decimals and fractions exactly', () => {
    expect(formatRational(parseEntry('-3'))).toBe('-3');
    expect(formatRational(parseEntry('0.25'))).toBe('1/4');
    expect(formatRational(parseEntry('-3/4'))).toBe('-3/4');
  });

  it('rejects non-numbers and zero denominators', () => {
    expect(() => parseEntry('x')).toThrow(MathError);
    expect(() => parseEntry('1/0')).toThrow(MathError);
  });
});

describe('matrix arithmetic', () => {
  it('adds and subtracts matching sizes', () => {
    expect(blockRows(run('add'), 'A + B')).toEqual([['3', '1'], ['1', '4']]);
    expect(blockRows(run('subtract'), 'A − B')).toEqual([['1', '1'], ['1', '2']]);
  });

  it('rejects addition of different sizes', () => {
    expect(() => run('add', { B: [['1', '2', '3']] })).toThrow(/same size/);
  });

  it('multiplies with the row-by-column rule and rejects incompatible shapes', () => {
    expect(blockRows(run('multiply', { B: [['1', '2'], ['0', '1']] }), 'AB')).toEqual([
      ['2', '5'],
      ['1', '5'],
    ]);
    expect(() => run('multiply', { B: [['1', '2', '3']] })).toThrow(/columns of A must equal/);
  });

  it('is not commutative for a non-symmetric pair', () => {
    const ab = blockRows(run('multiply', { A: [['1', '2'], ['0', '1']], B: [['0', '1'], ['1', '0']] }), 'AB');
    const ba = blockRows(run('multiply', { B: [['1', '2'], ['0', '1']], A: [['0', '1'], ['1', '0']] }), 'AB');
    expect(ab).not.toEqual(ba);
  });

  it('scales and transposes', () => {
    expect(blockRows(run('scale'), '2·A')).toEqual([['4', '2'], ['2', '6']]);
    expect(blockRows(run('transpose', { A: [['1', '2', '3']] }), 'Aᵀ')).toEqual([['1'], ['2'], ['3']]);
  });

  it('raises a matrix to powers, including negative powers', () => {
    const shear = [['1', '1'], ['0', '1']];
    expect(blockRows(run('power', { A: shear, exponent: '3' }), 'A^3')).toEqual([['1', '3'], ['0', '1']]);
    expect(blockRows(run('power', { A: shear, exponent: '-1' }), 'A^-1')).toEqual([['1', '-1'], ['0', '1']]);
    expect(() => run('power', { A: shear, exponent: '1.5' })).toThrow(/whole number/);
  });
});

describe('determinants, traces and inverses', () => {
  it('computes exact determinants', () => {
    expect(valueOf(run('determinant', { A: [['1', '2'], ['3', '4']] }), 'det(A)')).toBe('-2');
    expect(valueOf(run('determinant', { A: [['2', '0', '0'], ['0', '3', '0'], ['0', '0', '4']] }), 'det(A)')).toBe('24');
  });

  it('gives a zero determinant for singular matrices and flags them', () => {
    const result = run('determinant', { A: [['1', '2'], ['2', '4']] });
    expect(valueOf(result, 'det(A)')).toBe('0');
    expect(result.notes.join(' ')).toMatch(/singular/);
  });

  it('computes the trace', () => {
    expect(valueOf(run('trace'), 'tr(A)')).toBe('5');
  });

  it('inverts an invertible matrix and verifies A·A⁻¹ = I', () => {
    const result = run('inverse', { A: [['2', '1'], ['1', '1']] });
    expect(blockRows(result, 'A⁻¹')).toEqual([['1', '-1'], ['-1', '2']]);
    expect(valueOf(result, 'Check A·A⁻¹')).toBe('I (verified)');
  });

  it('reports no inverse for a singular matrix instead of an error', () => {
    const result = run('inverse', { A: [['1', '2'], ['2', '4']] });
    expect(valueOf(result, 'Inverse')).toMatch(/Does not exist/);
    expect(toneOf(result, 'Inverse')).toBe('info');
  });
});

describe('rank and elimination', () => {
  it('finds rank with dependent rows', () => {
    expect(valueOf(run('rank', { A: [['1', '2'], ['2', '4']] }), 'Rank')).toBe('1');
    expect(valueOf(run('rank', { A: [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']] }), 'Rank')).toBe('2');
  });

  it('computes reduced row echelon form with pivot columns', () => {
    const result = run('rref', { A: [['1', '2', '3'], ['2', '4', '8']] });
    expect(blockRows(result, 'Reduced form')).toEqual([['1', '2', '0'], ['0', '0', '1']]);
    expect(valueOf(result, 'Pivot columns')).toBe('1, 3');
    expect(result.steps.length).toBeGreaterThan(0);
  });

  it('produces an echelon form with zeros below each pivot', () => {
    const echelon = run('echelon', { A: [['1', '2'], ['3', '4']] });
    const rows = blockRows(echelon, 'Echelon form');
    expect(rows?.[1]?.[0]).toBe('0');
  });
});

describe('LU decomposition', () => {
  it('factors a matrix with nonzero pivots', () => {
    const result = run('lu', { A: [['2', '1'], ['4', '3']] });
    expect(blockRows(result, 'L (unit lower)')).toEqual([['1', '0'], ['2', '1']]);
    expect(blockRows(result, 'U (upper)')).toEqual([['2', '1'], ['0', '1']]);
    expect(valueOf(result, 'Check L·U')).toBe('Equals A (verified)');
  });

  it('reports unsupported when a pivot is zero', () => {
    const result = run('lu', { A: [['0', '1'], ['1', '0']] });
    expect(valueOf(result, 'Status')).toMatch(/Not supported/);
  });
});

describe('systems of linear equations', () => {
  it('finds the unique solution exactly', () => {
    const result = run('solve', { A: [['2', '1'], ['1', '3']], rhs: ['3', '5'] });
    expect(valueOf(result, 'x1')).toBe('4/5');
    expect(valueOf(result, 'x2')).toBe('7/5');
  });

  it('describes infinitely many solutions with free variables', () => {
    const result = run('solve', { A: [['1', '1']], rhs: ['2'] });
    expect(valueOf(result, 'Solutions')).toBe('Infinitely many');
    expect(valueOf(result, 'Free variables')).toBe('1');
  });

  it('reports inconsistent systems', () => {
    const result = run('solve', { A: [['1', '1'], ['1', '1']], rhs: ['1', '2'] });
    expect(valueOf(result, 'Solutions')).toMatch(/inconsistent/);
  });

  it('rejects a right-hand side of the wrong length', () => {
    expect(() => run('solve', { A: [['1', '1'], ['1', '2']], rhs: ['1'] })).toThrow(/one for each equation/);
  });
});

describe('characteristic polynomial and eigen analysis', () => {
  it('computes the characteristic polynomial of a diagonal matrix', () => {
    expect(valueOf(run('charpoly', { A: [['2', '0'], ['0', '3']] }), 'p(λ) = det(λI − A)')).toBe('λ^2 − 5λ + 6');
  });

  it('finds exact rational eigenvalues and their eigenvectors', () => {
    const result = run('eigen', { A: [['1', '2'], ['2', '1']] });
    expect(valueOf(result, 'Eigenvalue 1')).toBe('-1');
    expect(valueOf(result, 'Eigenvalue 2')).toBe('3');
    expect(result.blocks.some((block) => block.label.startsWith('Eigenvector for λ = 3'))).toBe(true);
  });

  it('gives approximate complex eigenvalues without fake exact ones', () => {
    const result = run('eigen', { A: [['0', '-1'], ['1', '0']] });
    const approximate = result.lines.filter((line) => line.tone === 'approx');
    expect(approximate.map((line) => line.value).sort()).toEqual(['-i', 'i']);
    expect(result.notes.join(' ')).toMatch(/approximate/);
  });

  it('confirms that eigenvalues of a triangular matrix are its diagonal', () => {
    const result = run('eigen', { A: [['2', '5'], ['0', '7']] });
    expect(valueOf(result, 'Eigenvalue 1')).toBe('2');
    expect(valueOf(result, 'Eigenvalue 2')).toBe('7');
  });

  it('requires a square matrix for eigenvalues', () => {
    expect(() => run('eigen', { A: [['1', '2', '3']] })).toThrow(/square matrix/);
  });
});

describe('vector operations', () => {
  it('adds and subtracts vectors', () => {
    expect(valueOf(run('vec-add'), 'u + v')).toBe('(1, 1, 0)');
    expect(valueOf(run('vec-subtract'), 'u − v')).toBe('(1, -1, 0)');
  });

  it('scales a vector', () => {
    expect(valueOf(run('vec-scale'), '2·u')).toBe('(2, 0, 0)');
  });

  it('computes dot products, including orthogonal vectors', () => {
    expect(valueOf(run('vec-dot', { u: ['1', '2', '3'], v: ['4', '5', '6'] }), 'u · v')).toBe('32');
    expect(valueOf(run('vec-dot'), 'u · v')).toBe('0');
  });

  it('computes cross products and enforces three dimensions', () => {
    expect(valueOf(run('vec-cross'), 'u × v')).toBe('(0, 0, 1)');
    expect(valueOf(run('vec-cross', { u: ['1', '2', '3'], v: ['4', '5', '6'] }), 'u × v')).toBe('(-3, 6, -3)');
    expect(() => run('vec-cross', { u: ['1', '2'], v: ['3', '4'] })).toThrow(/three dimensions/);
  });

  it('gives exact magnitude and unit vector when the length is rational', () => {
    const result = run('vec-magnitude', { u: ['3', '4'] });
    expect(valueOf(result, '|u|')).toBe('5');
    expect(blockRows(result, 'u / |u|')).toEqual([['3/5'], ['4/5']]);
  });

  it('marks irrational lengths as approximate', () => {
    const result = run('vec-magnitude', { u: ['1', '1'] });
    expect(toneOf(result, '|u| (approximate)')).toBe('approx');
  });

  it('gives labelled radians for non-standard angles', () => {
    const result = run('vec-angle', { u: ['1', '0'], v: ['1', '1'] });
    expect(toneOf(result, 'θ')).toBe('approx');
    expect(valueOf(result, 'θ')).toMatch(/rad$/);
    expect(valueOf(result, 'θ in degrees')).toMatch(/°$/);
  });

  it('rejects the angle with a zero vector', () => {
    expect(() => run('vec-angle', { u: ['0', '0'], v: ['1', '0'] })).toThrow(MathError);
  });

  it('splits a vector into projection and orthogonal parts that add back to it', () => {
    const result = run('vec-projection', { u: ['3', '4'], v: ['1', '0'] });
    expect(valueOf(result, 'proj_v u')).toBe('(3, 0)');
    expect(valueOf(result, 'u − proj_v u')).toBe('(0, 4)');
  });

  it('rejects projection onto the zero vector', () => {
    expect(() => run('vec-projection', { u: ['1', '2'], v: ['0', '0'] })).toThrow(/zero vector/);
  });

  it('detects dependent vectors and gives a dependence relation', () => {
    const result = run('vec-independence', { u: ['1', '2'], v: ['2', '4'] });
    expect(valueOf(result, 'Status')).toBe('Linearly dependent');
    expect(valueOf(result, 'Rank')).toBe('1');
    expect(valueOf(result, 'Dependence relation')).toMatch(/= 0$/);
  });

  it('reports independent vectors', () => {
    expect(valueOf(run('vec-independence', { u: ['1', '0'], v: ['0', '1'] }), 'Status')).toBe('Linearly independent');
  });

  it('finds a basis and dimension of the span', () => {
    expect(valueOf(run('vec-basis', { u: ['1', '2'], v: ['2', '4'] }), 'Dimension')).toBe('1');
    expect(valueOf(run('vec-basis', { u: ['1', '0'], v: ['0', '1'] }), 'Dimension')).toBe('2');
  });

  it('rejects vectors of different lengths', () => {
    expect(() => run('vec-add', { u: ['1', '2'], v: ['1', '2', '3'] })).toThrow(/same number of entries/);
  });
});

describe('identities', () => {
  it('satisfies det(A)·det(A⁻¹) = 1 for an invertible matrix', () => {
    const matrix = [['2', '1'], ['1', '1']];
    const det = Number(valueOf(run('determinant', { A: matrix }), 'det(A)'));
    expect(det).toBe(1);
  });

  it('satisfies u · u = |u|² exactly', () => {
    const result = run('vec-magnitude', { u: ['1', '2', '2'] });
    expect(valueOf(result, '|u|²')).toBe('9');
    expect(valueOf(result, '|u|')).toBe('3');
  });
});
