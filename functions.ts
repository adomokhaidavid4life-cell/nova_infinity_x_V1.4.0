import { MathError } from './errors';
import type { AngleMode } from './types';

export interface FunctionDefinition {
  minArgs: number;
  maxArgs: number;
  call: (args: number[], angle: AngleMode) => number;
}

export const CONSTANT_NAMES: ReadonlySet<string> = new Set(['pi', 'e', 'ans', 'mem']);

const MAX_EXACT_FACTORIAL = 170;

export function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) {
    throw new MathError('Factorial is only defined for non-negative integers', 'domain');
  }
  if (n > MAX_EXACT_FACTORIAL) {
    throw new MathError('Factorial result is too large to represent', 'arithmetic');
  }
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

function requireInteger(value: number, name: string): number {
  if (!Number.isInteger(value)) throw new MathError(`${name} must be an integer`, 'domain');
  return value;
}

function normalizeDegrees(x: number): number {
  return ((x % 360) + 360) % 360;
}

function toRadians(x: number, angle: AngleMode): number {
  return angle === 'deg' ? (x * Math.PI) / 180 : x;
}

function fromRadians(x: number, angle: AngleMode): number {
  return angle === 'deg' ? (x * 180) / Math.PI : x;
}

function sine(x: number, angle: AngleMode): number {
  if (angle === 'rad') return Math.sin(x);
  const degrees = normalizeDegrees(x);
  if (degrees % 180 === 0) return 0;
  if (degrees === 90) return 1;
  if (degrees === 270) return -1;
  return Math.sin(toRadians(x, angle));
}

function cosine(x: number, angle: AngleMode): number {
  if (angle === 'rad') return Math.cos(x);
  const degrees = normalizeDegrees(x);
  if (degrees === 0) return 1;
  if (degrees === 180) return -1;
  if (degrees % 180 === 90) return 0;
  return Math.cos(toRadians(x, angle));
}

function tangent(x: number, angle: AngleMode): number {
  if (angle === 'rad') return Math.tan(x);
  const degrees = normalizeDegrees(x);
  if (degrees % 180 === 0) return 0;
  if (degrees % 180 === 90) {
    throw new MathError('Tangent is undefined at this angle', 'domain');
  }
  return Math.tan(toRadians(x, angle));
}

function requireInRange(x: number, min: number, max: number, name: string): number {
  if (x < min || x > max) {
    throw new MathError(`${name} needs an input between ${min} and ${max}`, 'domain');
  }
  return x;
}

function nthRoot(x: number, n: number): number {
  if (n === 0) throw new MathError('A root of order 0 is undefined', 'domain');
  if (x >= 0) return Math.pow(x, 1 / n);
  if (Number.isInteger(n) && n % 2 !== 0) return -Math.pow(-x, 1 / n);
  throw new MathError('This root of a negative number is not a real value', 'domain');
}

function logarithm(x: number, base?: number): number {
  if (x <= 0) throw new MathError('Logarithm needs a positive input', 'domain');
  if (base === undefined || base === 10) return Math.log10(x);
  if (base <= 0 || base === 1) throw new MathError('Logarithm base must be positive and not 1', 'domain');
  if (base === 2) return Math.log2(x);
  return Math.log(x) / Math.log(base);
}

function combinations(n: number, k: number): number {
  requireInteger(n, 'n');
  requireInteger(k, 'k');
  if (n < 0 || k < 0 || k > n) throw new MathError('nCr needs integers with 0 ≤ k ≤ n', 'domain');
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

function permutations(n: number, k: number): number {
  requireInteger(n, 'n');
  requireInteger(k, 'k');
  if (n < 0 || k < 0 || k > n) throw new MathError('nPr needs integers with 0 ≤ k ≤ n', 'domain');
  let result = 1;
  for (let i = 0; i < k; i++) result *= n - i;
  return result;
}

const unary = (call: (x: number, angle: AngleMode) => number): FunctionDefinition => ({
  minArgs: 1,
  maxArgs: 1,
  call: ([x], angle) => call(x, angle),
});

const plain = (fn: (x: number) => number): FunctionDefinition => unary((x) => fn(x));

export const FUNCTIONS: ReadonlyMap<string, FunctionDefinition> = new Map<string, FunctionDefinition>([
  ['sin', unary(sine)],
  ['cos', unary(cosine)],
  ['tan', unary(tangent)],
  ['asin', unary((x, angle) => fromRadians(Math.asin(requireInRange(x, -1, 1, 'asin')), angle))],
  ['acos', unary((x, angle) => fromRadians(Math.acos(requireInRange(x, -1, 1, 'acos')), angle))],
  ['atan', unary((x, angle) => fromRadians(Math.atan(x), angle))],
  ['sinh', plain(Math.sinh)],
  ['cosh', plain(Math.cosh)],
  ['tanh', plain(Math.tanh)],
  ['asinh', plain(Math.asinh)],
  ['acosh', plain((x) => Math.acosh(requireInRange(x, 1, Infinity, 'acosh')))],
  ['atanh', plain((x) => {
    if (x <= -1 || x >= 1) throw new MathError('atanh needs an input strictly between -1 and 1', 'domain');
    return Math.atanh(x);
  })],
  ['sqrt', plain((x) => {
    if (x < 0) throw new MathError('Square root of a negative number is not a real value', 'domain');
    return Math.sqrt(x);
  })],
  ['cbrt', plain((x) => nthRoot(x, 3))],
  ['root', { minArgs: 2, maxArgs: 2, call: ([n, x]) => nthRoot(x, n) }],
  ['ln', plain((x) => {
    if (x <= 0) throw new MathError('Logarithm needs a positive input', 'domain');
    return Math.log(x);
  })],
  ['log', { minArgs: 1, maxArgs: 2, call: ([x, base]) => logarithm(x, base) }],
  ['log2', plain((x) => logarithm(x, 2))],
  ['exp', plain(Math.exp)],
  ['abs', plain(Math.abs)],
  ['ncr', { minArgs: 2, maxArgs: 2, call: ([n, k]) => combinations(n, k) }],
  ['npr', { minArgs: 2, maxArgs: 2, call: ([n, k]) => permutations(n, k) }],
]);
