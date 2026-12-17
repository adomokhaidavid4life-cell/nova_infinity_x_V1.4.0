import { evalAt } from './evaluate';
import { CalculusError } from './errors';
import { formatExpr } from './format';
import { bin, fn, neg, numR, X, type Expr } from './expr';
import { differentiate } from './differentiate';
import type { Rational } from '@/math/rational';
import { ONE, ZERO, rat, rdiv, rmul, isOneR, isZeroR } from './rationals';
import { dependsOnX, degreeOf, polynomialExpr, sameExpr, simplify, substitute, toPolynomial, type Polynomial } from './simplify';
import { polyDivide, rationalForm } from './rational-function';
import { buildProduct, flattenProduct, onlyThrough, replaceSubtree, subtreesOf } from './transform';
import { tableAntiderivative, type Attempt } from './integrateTable';

const MAX_DEPTH = 8;

const INVERSE_FUNCTIONS = ['atan', 'asin', 'acos', 'asinh', 'acosh', 'atanh'];

const done = (expr: Expr, steps: string[]): Attempt => ({ expr, steps });

function integratePoly(p: Polynomial): Polynomial {
  return [ZERO, ...p.map((c, k) => rdiv(c, rat(k + 1)))];
}

function derivativePoly(p: Polynomial): Polynomial {
  return p.length <= 1 ? [ZERO] : p.slice(1).map((c, k) => rmul(c, rat(k + 1)));
}

const isZeroPoly = (p: Polynomial): boolean => p.every(isZeroR);

/** a and b such that e equals a·x + b, or null when e is not linear with a nonzero slope. */
export function linearParts(e: Expr): { a: Rational; b: Rational } | null {
  const p = toPolynomial(e);
  if (!p || p.length !== 2 || isZeroR(p[1])) return null;
  return { a: p[1], b: p[0] };
}

function attempt(e: Expr, depth: number): Attempt | null {
  if (depth > MAX_DEPTH) return null;
  if (!dependsOnX(e)) {
    return done(bin('*', e, X), [`Constant rule: the integral of ${formatExpr(e)} is ${formatExpr(e)}·x.`]);
  }
  if (e.kind === 'neg') {
    const inner = attempt(e.arg, depth + 1);
    return inner && done(neg(inner.expr), [...inner.steps]);
  }
  if (e.kind === 'bin' && (e.op === '+' || e.op === '-')) {
    const left = attempt(e.left, depth + 1);
    const right = attempt(e.right, depth + 1);
    if (!left || !right) return null;
    return done(bin(e.op, left.expr, right.expr), ['Sum rule: integrate term by term.', ...left.steps, ...right.steps]);
  }
  const poly = toPolynomial(e);
  if (poly) {
    return done(polynomialExpr(integratePoly(poly)), ['Power rule term by term: raise each power of x by one and divide by the new power.']);
  }
  const product = flattenProduct(e);
  const constants = product.factors.filter((f) => !dependsOnX(f));
  const varying = product.factors.filter((f) => dependsOnX(f));
  if ((constants.length > 0 || !isOneR(product.coef)) && varying.length > 0) {
    const inner = attempt(buildProduct({ coef: ONE, factors: varying }), depth + 1);
    if (!inner) return null;
    const pulled = buildProduct({ coef: product.coef, factors: constants });
    return done(bin('*', pulled, inner.expr), [`Constant multiple rule: pull ${formatExpr(pulled)} outside the integral.`, ...inner.steps]);
  }
  const table = tableAntiderivative(e);
  if (table) return table;
  return rationalDivision(e, depth) ?? linearSubstitution(e, depth) ?? byParts(e, depth) ?? uSubstitution(e, depth);
}

function rationalDivision(e: Expr, depth: number): Attempt | null {
  const form = rationalForm(e);
  if (!form || degreeOf(form.den) < 1 || degreeOf(form.num) < degreeOf(form.den)) return null;
  const { quotient, remainder } = polyDivide(form.num, form.den);
  const steps = [`Polynomial division: the fraction splits into a polynomial and a proper fraction over ${formatExpr(polynomialExpr(form.den))}.`];
  const polynomialPart = polynomialExpr(integratePoly(quotient));
  if (isZeroPoly(remainder)) return done(simplify(polynomialPart), steps);
  const properPart = attempt(simplify(bin('/', polynomialExpr(remainder), polynomialExpr(form.den))), depth + 1);
  if (!properPart) return null;
  return done(simplify(bin('+', polynomialPart, properPart.expr)), [...steps, ...properPart.steps]);
}

function linearSubstitution(e: Expr, depth: number): Attempt | null {
  for (const candidate of subtreesOf(e)) {
    if (candidate.kind === 'var' || !dependsOnX(candidate)) continue;
    const lin = linearParts(candidate);
    if (!lin || !onlyThrough(e, candidate)) continue;
    const inner = attempt(replaceSubtree(e, candidate, X), depth + 1);
    if (!inner) continue;
    const body = substitute(inner.expr, candidate);
    const expr = isOneR(lin.a) ? body : bin('/', body, numR(lin.a));
    const slope = isOneR(lin.a) ? [] : [`Dividing by the slope ${formatExpr(numR(lin.a))} of u.`];
    return done(expr, [`Linear substitution u = ${formatExpr(candidate)}.`, ...slope, ...inner.steps]);
  }
  return null;
}

function byParts(e: Expr, depth: number): Attempt | null {
  const product = flattenProduct(e);
  const transcendental = product.factors.filter((f) => dependsOnX(f) && toPolynomial(f) === null);
  if (transcendental.length !== 1) return null;
  const polynomialFactors = product.factors.filter((f) => f !== transcendental[0]);
  const P = toPolynomial(buildProduct({ coef: product.coef, factors: polynomialFactors }));
  if (!P || degreeOf(P) < 1) return null;
  const T = transcendental[0];
  const uExpr = polynomialExpr(P);

  if (T.kind === 'fn' && T.name === 'ln' && T.arg.kind === 'var') {
    const Q = integratePoly(P);
    const reduced = Q.map((c, k) => (k === 0 ? ZERO : rdiv(c, rat(k))));
    return done(
      bin('-', bin('*', polynomialExpr(Q), fn('ln', X)), polynomialExpr(reduced)),
      [`Integration by parts with u = ln x and dv = ${formatExpr(uExpr)} dx (valid for x > 0).`],
    );
  }

  if (T.kind === 'fn' && INVERSE_FUNCTIONS.includes(T.name) && T.arg.kind === 'var') {
    const Q = integratePoly(P);
    const dT = simplify(differentiate(T).expr);
    const rest = attempt(simplify(bin('*', polynomialExpr(Q), dT)), depth + 1);
    if (!rest) return null;
    return done(bin('-', bin('*', polynomialExpr(Q), T), rest.expr), [
      `Integration by parts with u = ${formatExpr(T)} and dv = ${formatExpr(uExpr)} dx.`,
      ...rest.steps,
    ]);
  }

  const isExponentialOrTrig = T.kind === 'fn' && ['exp', 'sin', 'cos', 'sinh', 'cosh'].includes(T.name);
  if (!isExponentialOrTrig || !linearParts(T.arg)) return null;
  const antiT = attempt(T, depth + 1);
  if (!antiT) return null;
  const firstTerm = bin('*', uExpr, antiT.expr);
  const steps = [`Integration by parts with u = ${formatExpr(uExpr)} and dv = ${formatExpr(T)} dx.`, ...antiT.steps];
  const dP = derivativePoly(P);
  if (isZeroPoly(dP)) return done(firstTerm, steps);
  const rest = attempt(simplify(bin('*', polynomialExpr(dP), antiT.expr)), depth + 1);
  if (!rest) return null;
  return done(bin('-', firstTerm, rest.expr), [...steps, ...rest.steps]);
}

function safeDerivative(g: Expr): Expr | null {
  if (subtreesOf(g).some((node) => node.kind === 'fn' && node.name === 'abs')) return null;
  return simplify(differentiate(g).expr);
}

function uSubstitution(e: Expr, depth: number): Attempt | null {
  const product = flattenProduct(e);
  for (const g of subtreesOf(e)) {
    if (g.kind === 'var' || g.kind === 'num' || g.kind === 'const' || !dependsOnX(g) || linearParts(g)) continue;
    const dg = safeDerivative(g);
    if (!dg) continue;
    const derivative = flattenProduct(dg);
    if (isZeroR(derivative.coef) || derivative.factors.length === 0) continue;
    const remaining = [...product.factors];
    let matched = true;
    for (const factor of derivative.factors) {
      const index = remaining.findIndex((r) => sameExpr(r, factor));
      if (index < 0) {
        matched = false;
        break;
      }
      remaining.splice(index, 1);
    }
    if (!matched) continue;
    const rest = buildProduct({ coef: rdiv(product.coef, derivative.coef), factors: remaining });
    if (!onlyThrough(rest, g)) continue;
    const inner = attempt(replaceSubtree(rest, g, X), depth + 1);
    if (!inner) continue;
    return done(substitute(inner.expr, g), [`Substitution u = ${formatExpr(g)}, so du = ${formatExpr(dg)} dx.`, ...inner.steps]);
  }
  return null;
}

/** Checks F' = f at sample points; a candidate antiderivative that fails is rejected. */
export function verifyAntiderivative(F: Expr, f: Expr): boolean {
  const samples = [0.37, 0.81, 1.23, -0.64, 1.9, -1.4, 2.6, 0.12, 3.3];
  const h = 1e-5;
  let checked = 0;
  for (const x of samples) {
    const target = evalAt(f, x);
    if (!Number.isFinite(target)) continue;
    const slope = (evalAt(F, x + h) - evalAt(F, x - h)) / (2 * h);
    if (!Number.isFinite(slope)) return false;
    if (Math.abs(slope - target) > 1e-4 * (1 + Math.abs(target))) return false;
    checked += 1;
  }
  return checked >= 3;
}

export interface IndefiniteIntegral {
  readonly expr: Expr;
  readonly steps: readonly string[];
}

export function integrateIndefinite(f: Expr): IndefiniteIntegral {
  const integrand = simplify(f);
  const result = attempt(integrand, 0);
  if (!result || !verifyAntiderivative(result.expr, integrand)) {
    throw new CalculusError(
      'No exact antiderivative was found for this integrand with the rules available. Try a definite integral for a numerical estimate.',
      'unsupported',
    );
  }
  return { expr: simplify(result.expr), steps: [...new Set(result.steps)] };
}
