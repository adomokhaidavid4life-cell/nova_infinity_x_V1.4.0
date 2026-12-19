import type { ComplexInputs, ComplexOperation } from '@/complex';
import type { TrigFunction } from '@/complex';

export type ComplexField = 'z' | 'w' | 'n' | 'angle' | 'fn' | 'coefficients';

export const OPERATION_GROUPS: { label: string; operations: ComplexOperation[] }[] = [
  { label: 'Arithmetic', operations: ['add', 'subtract', 'multiply', 'divide'] },
  { label: 'Powers & roots', operations: ['power', 'roots', 'demoivre'] },
  { label: 'Forms & parts', operations: ['properties', 'euler'] },
  { label: 'Logs & functions', operations: ['log', 'function'] },
  { label: 'Equations', operations: ['solve'] },
];

export const OPERATION_HINTS: Record<ComplexOperation, string> = {
  add: 'Adds the real parts and the imaginary parts separately.',
  subtract: 'Subtracts the real parts and the imaginary parts separately.',
  multiply: 'Expands the product and uses i² = −1 to collect the real and imaginary parts.',
  divide: 'Multiplies the top and bottom by the conjugate of w, so the bottom becomes the real number |w|².',
  power: 'Whole-number exponents give exact answers. Other exponents use the principal logarithm and are approximate.',
  roots: 'Finds all n roots of z, spaced evenly around a circle. Square roots are exact when they exist.',
  demoivre: 'Writes z in polar form and applies De Moivre: zⁿ = rⁿ(cos nθ + i sin nθ).',
  properties: 'Gives the real and imaginary parts, conjugate, modulus, argument, polar form and Euler form of z.',
  euler: 'Evaluates e^(iθ) = cos θ + i sin θ. Angles are in radians. Type pi/3 or a decimal such as 0.5.',
  log: 'Principal logarithm Log z = ln|z| + i·Arg z, with Arg in (−π, π], plus nearby branches.',
  function: 'Complex exponential, trigonometric and hyperbolic functions, evaluated from their real formulas.',
  solve: 'Solves a polynomial equation with complex coefficients. Linear and quadratic equations are exact when possible.',
};

export const OPERATION_FIELDS: Record<ComplexOperation, ComplexField[]> = {
  add: ['z', 'w'],
  subtract: ['z', 'w'],
  multiply: ['z', 'w'],
  divide: ['z', 'w'],
  power: ['z', 'w'],
  roots: ['z', 'n'],
  demoivre: ['z', 'n'],
  properties: ['z'],
  euler: ['angle'],
  log: ['z'],
  function: ['z', 'fn'],
  solve: ['coefficients'],
};

export const TRIG_FUNCTIONS: TrigFunction[] = ['exp', 'sin', 'cos', 'tan', 'sinh', 'cosh', 'tanh'];

export const DEFAULT_OPERATION: ComplexOperation = 'multiply';

export const DEFAULT_INPUTS: ComplexInputs = {
  z: '3 + 4i',
  w: '1 - 2i',
  n: '3',
  angle: 'pi/3',
  fn: 'sin',
  coefficients: ['1', '0', '1'],
};

export const PLANE_OPERATIONS: ComplexOperation[] = ['add', 'subtract', 'multiply', 'divide', 'power'];

export const MAX_COEFFICIENT_DEGREE = 3;
