import type { Rational } from '@/math/rational';
import { formatExpr } from './format';
import { CalculusError } from './errors';
import { bin, fn, neg, num, numR, X, type Expr, type FnName } from './expr';
import { isIntegerR, isOneR, isZeroR, ONE, radd, rdiv, rmul, rneg, rpow, rsub, ZERO } from './rationals';

export function dependsOnX(e: Expr): boolean {
  switch (e.kind) {
    case 'var':
      return true;
    case 'num':
    case 'const':
      return false;
    case 'neg':
    case 'fn':
      return dependsOnX(e.arg);
    case 'bin':
      return dependsOnX(e.left) || dependsOnX(e.right);
  }
}

export function substitute(e: Expr, value: Expr): Expr {
  switch (e.kind) {
    case 'var':
      return value;
    case 'num':
    case 'const':
      return e;
    case 'neg':
      return neg(substitute(e.arg, value));
    case 'fn':
      return fn(e.name, substitute(e.arg, value));
    case 'bin':
      return bin(e.op, substitute(e.left, value), substitute(e.right, value));
  }
}

export const sameExpr = (a: Expr, b: Expr): boolean => formatExpr(a) === formatExpr(b);

const isNum = (e: Expr, test: (value: Rational) => boolean): boolean => e.kind === 'num' && test(e.value);
const isZeroNum = (e: Expr): boolean => isNum(e, isZeroR);
const isOneNum = (e: Expr): boolean => isNum(e, isOneR);

const ZERO_TO_ZERO: ReadonlySet<FnName> = new Set(['sin', 'tan', 'asin', 'atan', 'sinh', 'tanh', 'asinh', 'atanh', 'abs']);
const ZERO_TO_ONE: ReadonlySet<FnName> = new Set(['cos', 'cosh', 'sec', 'exp']);

function simplifyFn(name: FnName, arg: Expr): Expr {
  if (arg.kind === 'num') {
    if (isZeroR(arg.value)) {
      if (ZERO_TO_ZERO.has(name)) return num(0);
      if (ZERO_TO_ONE.has(name)) return num(1);
    }
    if (name === 'ln' && isOneR(arg.value)) return num(0);
    if (name === 'abs') return numR(arg.value.numerator < 0n ? rneg(arg.value) : arg.value);
  }
  if (arg.kind === 'const' && arg.name === 'pi') {
    if (name === 'sin' || name === 'tan') return num(0);
    if (name === 'cos') return num(-1);
  }
  if (name === 'ln' && arg.kind === 'const' && arg.name === 'e') return num(1);
  if (name === 'ln' && arg.kind === 'fn' && arg.name === 'exp') return arg.arg;
  return fn(name, arg);
}

function simplifyNeg(arg: Expr): Expr {
  if (arg.kind === 'num') return numR(rneg(arg.value));
  if (arg.kind === 'neg') return arg.arg;
  return neg(arg);
}

function simplifyBin(op: '+' | '-' | '*' | '/' | '^', left: Expr, right: Expr): Expr {
  if (left.kind === 'num' && right.kind === 'num') {
    const folded = foldNumbers(op, left.value, right.value);
    if (folded) return folded;
  }
  switch (op) {
    case '+':
      if (isZeroNum(left)) return right;
      if (isZeroNum(right)) return left;
      if (right.kind === 'neg') return simplifyBin('-', left, right.arg);
      if (left.kind === 'neg') return simplifyBin('-', right, left.arg);
      return bin('+', left, right);
    case '-':
      if (isZeroNum(right)) return left;
      if (isZeroNum(left)) return simplifyNeg(right);
      if (right.kind === 'neg') return simplifyBin('+', left, right.arg);
      if (sameExpr(left, right)) return num(0);
      return bin('-', left, right);
    case '*':
      if (isZeroNum(left) || isZeroNum(right)) return num(0);
      if (isOneNum(left)) return right;
      if (isOneNum(right)) return left;
      if (left.kind === 'num' && right.kind === 'bin' && right.op === '*' && right.left.kind === 'num') {
        return simplifyBin('*', numR(rmul(left.value, right.left.value)), right.right);
      }
      if (isNum(left, (v) => v.numerator === -1n && v.denominator === 1n)) return simplifyNeg(right);
      if (isNum(right, (v) => v.numerator === -1n && v.denominator === 1n)) return simplifyNeg(left);
      if (left.kind === 'neg') return simplifyNeg(simplifyBin('*', left.arg, right));
      if (right.kind === 'neg') return simplifyNeg(simplifyBin('*', left, right.arg));
      return bin('*', left, right);
    case '/':
      if (isZeroNum(right)) return bin('/', left, right);
      if (isZeroNum(left)) return num(0);
      if (isOneNum(right)) return left;
      if (right.kind === 'neg') return simplifyNeg(simplifyBin('/', left, right.arg));
      return bin('/', left, right);
    case '^':
      if (isZeroNum(right) && !isZeroNum(left)) return num(1);
      if (isOneNum(right)) return left;
      if (isOneNum(left)) return num(1);
      return bin('^', left, right);
  }
}

function foldNumbers(op: '+' | '-' | '*' | '/' | '^', a: Rational, b: Rational): Expr | null {
  switch (op) {
    case '+':
      return numR(radd(a, b));
    case '-':
      return numR(rsub(a, b));
    case '*':
      return numR(rmul(a, b));
    case '/':
      return isZeroR(b) ? null : numR(rdiv(a, b));
    case '^': {
      if (!isIntegerR(b) || Math.abs(Number(b.numerator)) > 64) return null;
      const exponent = Number(b.numerator);
      if (exponent >= 0) return numR(rpow(a, exponent));
      if (isZeroR(a)) return null;
      return numR(rdiv(ONE, rpow(a, -exponent)));
    }
  }
}

export function simplify(e: Expr): Expr {
  switch (e.kind) {
    case 'num':
    case 'const':
    case 'var':
      return e;
    case 'neg':
      return simplifyNeg(simplify(e.arg));
    case 'fn':
      return simplifyFn(e.name, simplify(e.arg));
    case 'bin':
      return simplifyBin(e.op, simplify(e.left), simplify(e.right));
  }
}

export type Polynomial = Rational[];

const MAX_POLY_POWER = 24;

function trimPoly(p: Polynomial): Polynomial {
  const trimmed = [...p];
  while (trimmed.length > 1 && isZeroR(trimmed[trimmed.length - 1])) trimmed.pop();
  return trimmed;
}

export function addPoly(a: Polynomial, b: Polynomial): Polynomial {
  const length = Math.max(a.length, b.length);
  return trimPoly(Array.from({ length }, (_, i) => radd(a[i] ?? ZERO, b[i] ?? ZERO)));
}

export function mulPoly(a: Polynomial, b: Polynomial): Polynomial {
  const out: Rational[] = Array.from({ length: a.length + b.length - 1 }, () => ZERO);
  a.forEach((x, i) => b.forEach((y, j) => {
    out[i + j] = radd(out[i + j], rmul(x, y));
  }));
  return trimPoly(out);
}

/** Coefficients from lowest degree upward, or null if e is not a polynomial with rational coefficients. */
export function toPolynomial(e: Expr): Polynomial | null {
  switch (e.kind) {
    case 'num':
      return [e.value];
    case 'var':
      return [ZERO, ONE];
    case 'const':
    case 'fn':
      return null;
    case 'neg': {
      const inner = toPolynomial(e.arg);
      return inner && inner.map(rneg);
    }
    case 'bin': {
      if (e.op === '+' || e.op === '-') {
        const a = toPolynomial(e.left);
        const b = toPolynomial(e.right);
        if (!a || !b) return null;
        return addPoly(a, e.op === '+' ? b : b.map(rneg));
      }
      if (e.op === '*') {
        const a = toPolynomial(e.left);
        const b = toPolynomial(e.right);
        return a && b ? mulPoly(a, b) : null;
      }
      if (e.op === '/') {
        const a = toPolynomial(e.left);
        const b = toPolynomial(e.right);
        if (!a || !b || b.length !== 1 || isZeroR(b[0])) return null;
        return a.map((c) => rdiv(c, b[0]));
      }
      const base = toPolynomial(e.left);
      if (!base || e.right.kind !== 'num' || !isIntegerR(e.right.value)) return null;
      const power = Number(e.right.value.numerator);
      if (power < 0 || power > MAX_POLY_POWER) return null;
      let result: Polynomial = [ONE];
      for (let i = 0; i < power; i++) result = mulPoly(result, base);
      return result;
    }
  }
}

export function degreeOf(p: Polynomial): number {
  let degree = p.length - 1;
  while (degree >= 0 && isZeroR(p[degree])) degree -= 1;
  return degree;
}

export function exactRational(e: Expr): Rational | null {
  const s = simplify(e);
  return s.kind === 'num' ? s.value : null;
}

export function requireNoX(e: Expr, what: string): void {
  if (dependsOnX(e)) throw new CalculusError(`${what} must not contain x.`);
}

export const polynomialExpr = (p: Polynomial): Expr => {
  let result: Expr = num(0);
  p.forEach((coefficient, power) => {
    if (isZeroR(coefficient)) return;
    const monomial: Expr = power === 0 ? numR(coefficient) : power === 1 ? bin('*', numR(coefficient), X) : bin('*', numR(coefficient), bin('^', X, num(power)));
    result = isZeroNum(result) ? monomial : bin('+', result, monomial);
  });
  return simplify(result);
};
