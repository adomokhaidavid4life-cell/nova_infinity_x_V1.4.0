import { toNumberR } from './rationals';
import type { Expr, FnName } from './expr';

const FUNCTIONS: Record<FnName, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  cot: (x) => 1 / Math.tan(x),
  sec: (x) => 1 / Math.cos(x),
  csc: (x) => 1 / Math.sin(x),
  asin: (x) => (Math.abs(x) > 1 ? NaN : Math.asin(x)),
  acos: (x) => (Math.abs(x) > 1 ? NaN : Math.acos(x)),
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  asinh: Math.asinh,
  acosh: (x) => (x < 1 ? NaN : Math.acosh(x)),
  atanh: (x) => (Math.abs(x) > 1 ? NaN : Math.atanh(x)),
  exp: Math.exp,
  ln: (x) => (x < 0 ? NaN : x === 0 ? -Infinity : Math.log(x)),
  abs: Math.abs,
};

/** Numeric value of e at x. NaN means undefined; +/-Infinity means unbounded. */
export function evalAt(e: Expr, x: number): number {
  switch (e.kind) {
    case 'num':
      return toNumberR(e.value);
    case 'const':
      return e.name === 'pi' ? Math.PI : Math.E;
    case 'var':
      return x;
    case 'neg':
      return -evalAt(e.arg, x);
    case 'fn':
      return FUNCTIONS[e.name](evalAt(e.arg, x));
    case 'bin': {
      const a = evalAt(e.left, x);
      const b = evalAt(e.right, x);
      switch (e.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return a / b;
        case '^':
          return Math.pow(a, b);
      }
    }
  }
}

export const isFiniteNumber = (value: number): boolean => Number.isFinite(value);
