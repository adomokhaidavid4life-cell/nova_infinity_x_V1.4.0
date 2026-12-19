import type { Rational } from '@/math/rational';
import { formatExpr } from './format';
import { bin, fn, neg, num, numR, sqrtE, X, type Expr, type FnName } from './expr';
import { radd, ratio, ONE } from './rationals';
import { exactRational } from './simplify';
import { polyEquals } from './rational-function';

export interface Attempt {
  readonly expr: Expr;
  readonly steps: readonly string[];
}

const done = (expr: Expr, steps: string[]): Attempt => ({ expr, steps });
const abs = (e: Expr): Expr => fn('abs', e);
const ln = (e: Expr): Expr => fn('ln', e);
const square = (e: Expr): Expr => bin('^', e, num(2));

const isHalf = (r: Rational): boolean => r.numerator === 1n && r.denominator === 2n;
const isExactly = (e: Expr, value: number): boolean => {
  const r = exactRational(e);
  return r !== null && r.denominator === 1n && r.numerator === BigInt(value);
};

function functionOfX(name: FnName): Attempt | null {
  switch (name) {
    case 'exp':
      return done(fn('exp', X), ['Exponential rule: the integral of eˣ is eˣ.']);
    case 'sin':
      return done(neg(fn('cos', X)), ['Sine rule: the integral of sin x is −cos x.']);
    case 'cos':
      return done(fn('sin', X), ['Cosine rule: the integral of cos x is sin x.']);
    case 'tan':
      return done(neg(ln(abs(fn('cos', X)))), ['Tangent rule: the integral of tan x is −ln|cos x| (valid where cos x ≠ 0).']);
    case 'cot':
      return done(ln(abs(fn('sin', X))), ['Cotangent rule: the integral of cot x is ln|sin x| (valid where sin x ≠ 0).']);
    case 'sec':
      return done(ln(abs(bin('+', fn('sec', X), fn('tan', X)))), ['Secant rule: the integral of sec x is ln|sec x + tan x|.']);
    case 'csc':
      return done(ln(abs(bin('-', fn('csc', X), fn('cot', X)))), ['Cosecant rule: the integral of csc x is ln|csc x − cot x|.']);
    case 'sinh':
      return done(fn('cosh', X), ['Hyperbolic rule: the integral of sinh x is cosh x.']);
    case 'cosh':
      return done(fn('sinh', X), ['Hyperbolic rule: the integral of cosh x is sinh x.']);
    case 'tanh':
      return done(ln(fn('cosh', X)), ['The integral of tanh x is ln(cosh x), which is defined for every x.']);
    case 'atan':
      return done(
        bin('-', bin('*', X, fn('atan', X)), bin('*', numR(ratio(1, 2)), ln(bin('+', num(1), square(X))))),
        ['By parts with u = arctan x: the integral is x·arctan x − ½·ln(1 + x²).'],
      );
    case 'asin':
      return done(
        bin('+', bin('*', X, fn('asin', X)), sqrtE(bin('-', num(1), square(X)))),
        ['By parts with u = arcsin x: the integral is x·arcsin x + √(1 − x²) (valid for |x| ≤ 1).'],
      );
    case 'acos':
      return done(
        bin('-', bin('*', X, fn('acos', X)), sqrtE(bin('-', num(1), square(X)))),
        ['By parts with u = arccos x: the integral is x·arccos x − √(1 − x²) (valid for |x| ≤ 1).'],
      );
    case 'asinh':
      return done(
        bin('-', bin('*', X, fn('asinh', X)), sqrtE(bin('+', num(1), square(X)))),
        ['By parts with u = arsinh x: the integral is x·arsinh x − √(1 + x²).'],
      );
    case 'acosh':
      return done(
        bin('-', bin('*', X, fn('acosh', X)), sqrtE(bin('-', square(X), num(1)))),
        ['By parts with u = arcosh x: the integral is x·arcosh x − √(x² − 1) (valid for x ≥ 1).'],
      );
    case 'atanh':
      return done(
        bin('+', bin('*', X, fn('atanh', X)), bin('*', numR(ratio(1, 2)), ln(abs(bin('-', num(1), square(X)))))),
        ['By parts with u = artanh x: the integral is x·artanh x + ½·ln|1 − x²| (valid for |x| < 1).'],
      );
    case 'ln':
      return done(bin('-', bin('*', X, ln(X)), X), ['By parts with u = ln x: the integral is x·ln x − x (valid for x > 0).']);
    case 'abs':
      return done(bin('/', bin('*', X, abs(X)), num(2)), ['The integral of |x| is x·|x| / 2.']);
    default:
      return null;
  }
}

function powerRule(r: Rational): Attempt {
  if (r.numerator === -1n && r.denominator === 1n) {
    return done(ln(abs(X)), ['Reciprocal rule: the integral of 1/x is ln|x| (valid for x ≠ 0).']);
  }
  const next = numR(radd(r, ONE));
  return done(
    bin('/', bin('^', X, next), next),
    [`Power rule: raise x to the power ${formatExpr(next)} and divide by that power (valid where the power is defined).`],
  );
}

function reciprocalDenominator(e: Expr): Expr | null {
  if (e.kind === 'bin' && e.op === '/' && isExactly(e.left, 1)) return e.right;
  if (e.kind === 'bin' && e.op === '^' && isExactly(e.right, -1)) return e.left;
  return null;
}

function reciprocalRule(d: Expr): Attempt | null {
  if (d.kind === 'var') return powerRule(ratio(-1, 1));
  if (d.kind === 'fn' && d.arg.kind === 'var') {
    switch (d.name) {
      case 'cos':
        return done(ln(abs(bin('+', fn('sec', X), fn('tan', X)))), ['Since 1/cos x = sec x, the integral is ln|sec x + tan x|.']);
      case 'sin':
        return done(ln(abs(bin('-', fn('csc', X), fn('cot', X)))), ['Since 1/sin x = csc x, the integral is ln|csc x − cot x|.']);
      case 'tan':
        return done(ln(abs(fn('sin', X))), ['Since 1/tan x = cot x, the integral is ln|sin x|.']);
      default:
        return null;
    }
  }
  if (d.kind === 'bin' && d.op === '^') {
    const power = d.left.kind === 'var' ? exactRational(d.right) : null;
    if (power) return powerRule(ratio(-Number(power.numerator), Number(power.denominator)));
    if (isExactly(d.right, 2) && d.left.kind === 'fn' && d.left.arg.kind === 'var') {
      if (d.left.name === 'cos') return done(fn('tan', X), ['Since 1/cos² x = sec² x, the integral is tan x.']);
      if (d.left.name === 'sin') return done(neg(fn('cot', X)), ['Since 1/sin² x = csc² x, the integral is −cot x.']);
    }
    const exponent = exactRational(d.right);
    if (exponent && isHalf(exponent)) {
      if (polyEquals(d.left, [1, 0, -1])) return done(fn('asin', X), ['The integral of 1/√(1 − x²) is arcsin x (valid for |x| < 1).']);
      if (polyEquals(d.left, [-1, 0, 1])) {
        return done(ln(abs(bin('+', X, sqrtE(bin('-', square(X), num(1)))))), ['The integral of 1/√(x² − 1) is ln|x + √(x² − 1)| (valid for |x| > 1).']);
      }
      if (polyEquals(d.left, [1, 0, 1])) return done(fn('asinh', X), ['The integral of 1/√(1 + x²) is arsinh x.']);
    }
  }
  if (polyEquals(d, [1, 0, 1])) return done(fn('atan', X), ['The integral of 1/(1 + x²) is arctan x.']);
  if (polyEquals(d, [1, 0, -1])) {
    return done(
      bin('*', numR(ratio(1, 2)), ln(abs(bin('/', bin('+', num(1), X), bin('-', num(1), X))))),
      ['Partial fractions: 1/(1 − x²) = ½·(1/(1 − x) + 1/(1 + x)), so the integral is ½·ln|(1 + x)/(1 − x)| (valid for |x| ≠ 1).'],
    );
  }
  if (polyEquals(d, [-1, 0, 1])) {
    return done(
      bin('*', numR(ratio(1, 2)), ln(abs(bin('/', bin('-', X, num(1)), bin('+', X, num(1)))))),
      ['Partial fractions: 1/(x² − 1) = ½·(1/(x − 1) − 1/(x + 1)), so the integral is ½·ln|(x − 1)/(x + 1)|.'],
    );
  }
  return null;
}

/** Antiderivatives of the standard forms whose argument is exactly x. */
export function tableAntiderivative(e: Expr): Attempt | null {
  if (e.kind === 'fn' && e.arg.kind === 'var') return functionOfX(e.name);
  if (e.kind === 'bin' && e.op === '^' && e.left.kind === 'var') {
    const exponent = exactRational(e.right);
    return exponent ? powerRule(exponent) : null;
  }
  if (e.kind === 'bin' && e.op === '^' && e.left.kind === 'fn' && e.left.arg.kind === 'var') {
    if (isExactly(e.right, 2)) {
      if (e.left.name === 'sec') return done(fn('tan', X), ['The integral of sec² x is tan x.']);
      if (e.left.name === 'csc') return done(neg(fn('cot', X)), ['The integral of csc² x is −cot x.']);
    }
  }
  const denominator = reciprocalDenominator(e);
  return denominator ? reciprocalRule(denominator) : null;
}
