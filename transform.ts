import type { Rational } from '@/math/rational';
import { bin, fn, neg, num, numR, type Expr } from './expr';
import { isZeroR, ONE, rdiv, rmul, rneg } from './rationals';
import { sameExpr } from './simplify';

export function subtreesOf(e: Expr): Expr[] {
  switch (e.kind) {
    case 'neg':
    case 'fn':
      return [e, ...subtreesOf(e.arg)];
    case 'bin':
      return [e, ...subtreesOf(e.left), ...subtreesOf(e.right)];
    default:
      return [e];
  }
}

export function replaceSubtree(e: Expr, target: Expr, replacement: Expr): Expr {
  if (sameExpr(e, target)) return replacement;
  switch (e.kind) {
    case 'neg':
      return neg(replaceSubtree(e.arg, target, replacement));
    case 'fn':
      return fn(e.name, replaceSubtree(e.arg, target, replacement));
    case 'bin':
      return bin(e.op, replaceSubtree(e.left, target, replacement), replaceSubtree(e.right, target, replacement));
    default:
      return e;
  }
}

/** True when every occurrence of the variable in e sits inside a copy of target. */
export function onlyThrough(e: Expr, target: Expr): boolean {
  if (sameExpr(e, target)) return true;
  switch (e.kind) {
    case 'var':
      return false;
    case 'neg':
    case 'fn':
      return onlyThrough(e.arg, target);
    case 'bin':
      return onlyThrough(e.left, target) && onlyThrough(e.right, target);
    default:
      return true;
  }
}

export interface Product {
  readonly coef: Rational;
  readonly factors: readonly Expr[];
}

const reciprocal = (factor: Expr): Expr => bin('^', factor, num(-1));

export function flattenProduct(e: Expr): Product {
  if (e.kind === 'num') return { coef: e.value, factors: [] };
  if (e.kind === 'neg') {
    const inner = flattenProduct(e.arg);
    return { coef: rneg(inner.coef), factors: inner.factors };
  }
  if (e.kind === 'bin' && e.op === '*') {
    const a = flattenProduct(e.left);
    const b = flattenProduct(e.right);
    return { coef: rmul(a.coef, b.coef), factors: [...a.factors, ...b.factors] };
  }
  if (e.kind === 'bin' && e.op === '/') {
    const top = flattenProduct(e.left);
    const bottom = flattenProduct(e.right);
    if (isZeroR(bottom.coef)) return { coef: ONE, factors: [e] };
    return { coef: rdiv(top.coef, bottom.coef), factors: [...top.factors, ...bottom.factors.map(reciprocal)] };
  }
  return { coef: ONE, factors: [e] };
}

export function buildProduct(p: Product): Expr {
  if (isZeroR(p.coef)) return num(0);
  const body = p.factors.reduce<Expr | null>((acc, factor) => (acc === null ? factor : bin('*', acc, factor)), null);
  if (body === null) return numR(p.coef);
  if (p.coef.numerator === 1n && p.coef.denominator === 1n) return body;
  if (p.coef.numerator === -1n && p.coef.denominator === 1n) return neg(body);
  return bin('*', numR(p.coef), body);
}
