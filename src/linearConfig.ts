import type { LinearInputs, LinearOperation } from '@/linear';

export type InputKey = 'A' | 'B' | 'u' | 'v' | 'scalar' | 'exponent' | 'rhs';

export const OPERATION_GROUPS: { label: string; operations: LinearOperation[] }[] = [
  { label: 'Matrix basics', operations: ['add', 'subtract', 'multiply', 'scale', 'transpose', 'trace'] },
  { label: 'Structure and solving', operations: ['determinant', 'inverse', 'rank', 'power', 'echelon', 'rref', 'lu', 'solve'] },
  { label: 'Eigen analysis', operations: ['charpoly', 'eigen'] },
  { label: 'Vector algebra', operations: ['vec-add', 'vec-subtract', 'vec-scale', 'vec-dot', 'vec-cross', 'vec-magnitude'] },
  { label: 'Vector geometry', operations: ['vec-angle', 'vec-projection', 'vec-independence', 'vec-basis'] },
];

export const OPERATION_INPUTS: Record<LinearOperation, readonly InputKey[]> = {
  add: ['A', 'B'],
  subtract: ['A', 'B'],
  multiply: ['A', 'B'],
  scale: ['A', 'scalar'],
  transpose: ['A'],
  determinant: ['A'],
  inverse: ['A'],
  rank: ['A'],
  trace: ['A'],
  power: ['A', 'exponent'],
  echelon: ['A'],
  rref: ['A'],
  lu: ['A'],
  solve: ['A', 'rhs'],
  charpoly: ['A'],
  eigen: ['A'],
  'vec-add': ['u', 'v'],
  'vec-subtract': ['u', 'v'],
  'vec-scale': ['u', 'scalar'],
  'vec-dot': ['u', 'v'],
  'vec-cross': ['u', 'v'],
  'vec-magnitude': ['u'],
  'vec-angle': ['u', 'v'],
  'vec-projection': ['u', 'v'],
  'vec-independence': ['u', 'v'],
  'vec-basis': ['u', 'v'],
};

export const OPERATION_HINTS: Record<LinearOperation, string> = {
  add: 'Adds two matrices of the same size, entry by entry.',
  subtract: 'Subtracts matrix B from matrix A, entry by entry.',
  multiply: 'Multiplies A by B. The columns of A must match the rows of B.',
  scale: 'Multiplies every entry of A by the scalar.',
  transpose: 'Flips A over its diagonal, turning rows into columns.',
  trace: 'Adds the diagonal entries of a square matrix.',
  determinant: 'Finds det(A) exactly. A zero result means A is singular.',
  inverse: 'Finds A⁻¹ so that A·A⁻¹ = I. Singular matrices have no inverse.',
  rank: 'Counts the independent rows, which equals the number of pivots.',
  power: 'Raises a square matrix to a whole-number power. Negative powers use the inverse.',
  echelon: 'Row reduces A to echelon form and shows each step.',
  rref: 'Gauss–Jordan elimination to reduced row echelon form.',
  lu: 'Factors A into L·U with no row swaps. Stops if a pivot is zero.',
  solve: 'Solves Ax = b and reports a unique, infinite or inconsistent answer.',
  charpoly: 'Computes det(λI − A) as a polynomial in λ.',
  eigen: 'Finds eigenvalues and an eigenvector for each. Irrational values are approximate.',
  'vec-add': 'Adds u and v component by component.',
  'vec-subtract': 'Subtracts v from u component by component.',
  'vec-scale': 'Multiplies every component of u by the scalar.',
  'vec-dot': 'Multiplies matching components and adds them up.',
  'vec-cross': 'Finds the vector perpendicular to both u and v. Needs 3 components.',
  'vec-magnitude': 'Finds the length of u and the unit vector pointing the same way.',
  'vec-angle': 'Finds the angle between u and v in radians and degrees.',
  'vec-projection': 'Splits u into the part along v and the part perpendicular to v.',
  'vec-independence': 'Checks whether u and v point in genuinely different directions.',
  'vec-basis': 'Finds a basis for the span of u and v and its dimension.',
};

export const DEFAULT_OPERATION: LinearOperation = 'solve';

export const DEFAULT_INPUTS: LinearInputs = {
  A: [
    ['2', '1'],
    ['1', '3'],
  ],
  B: [
    ['1', '0'],
    ['0', '1'],
  ],
  u: ['1', '2', '3'],
  v: ['4', '5', '6'],
  scalar: '2',
  exponent: '2',
  rhs: ['3', '5'],
};
