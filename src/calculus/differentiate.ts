import { formatExpr } from './format';
import { bin, fn, neg, num, sqrtE, type Expr } from './expr';
import { CalculusError } from './errors';
import { dependsOnX, simplify } from './simplify';

export interface Derivation {
  readonly expr: Expr;
  readonly steps: readonly string[];
}

const one = (): Expr => num(1);

function outerDerivative(name: string, u: Expr): Expr {
  switch (name) {
    case 'sin':
      return fn('cos', u);
    case 'cos':
      return neg(fn('sin', u));
    case 'tan':
      return bin('/', one(), bin('^', fn('cos', u), num(2)));
    case 'cot':
      return neg(bin('/', one(), bin('^', fn('sin', u), num(2))));
    case 'sec':
      return bin('*', fn('sec', u), fn('tan', u));
    case 'csc':
      return neg(bin('*', fn('csc', u), fn('cot', u)));
    case 'asin':
      return bin('/', one(), sqrtE(bin('-', num(1), bin('^', u, num(2)))));
    case 'acos':
      return neg(bin('/', one(), sqrtE(bin('-', num(1), bin('^', u, num(2))))));
    case 'atan':
      return bin('/', one(), bin('+', num(1), bin('^', u, num(2))));
    case 'sinh':
      return fn('cosh', u);
    case 'cosh':
      return fn('sinh', u);
    case 'tanh':
      return bin('/', one(), bin('^', fn('cosh', u), num(2)));
    case 'asinh':
      return bin('/', one(), sqrtE(bin('+', bin('^', u, num(2)), num(1))));
    case 'acosh':
      return bin('/', one(), sqrtE(bin('-', bin('^', u, num(2)), num(1))));
    case 'atanh':
      return bin('/', one(), bin('-', num(1), bin('^', u, num(2))));
    case 'exp':
      return fn('exp', u);
    case 'ln':
    default:
      return bin('/', one(), u);
  }
}

function derive(e: Expr, steps: string[]): Expr {
  if (!dependsOnX(e)) return num(0);
  switch (e.kind) {
    case 'var':
      return one();
    case 'neg':
      return neg(derive(e.arg, steps));
    case 'bin':
      return deriveBinary(e, steps);
    case 'fn': {
      if (e.name === 'abs') {
        throw new CalculusError('Absolute value cannot be differentiated symbolically yet.', 'unsupported');
      }
      steps.push(`Chain rule on ${formatExpr(e)}: differentiate the outside, then multiply by the derivative of ${formatExpr(e.arg)}.`);
      return bin('*', outerDerivative(e.name, e.arg), derive(e.arg, steps));
    }
    case 'num':
    case 'const':
      return num(0);
  }
}

function deriveBinary(e: Extract<Expr, { kind: 'bin' }>, steps: string[]): Expr {
  const { op, left, right } = e;
  if (op === '+' || op === '-') return bin(op, derive(left, steps), derive(right, steps));

  if (op === '*') {
    if (!dependsOnX(left)) {
      steps.push(`Constant multiple rule on ${formatExpr(e)}.`);
      return bin('*', left, derive(right, steps));
    }
    if (!dependsOnX(right)) {
      steps.push(`Constant multiple rule on ${formatExpr(e)}.`);
      return bin('*', right, derive(left, steps));
    }
    steps.push(`Product rule on ${formatExpr(e)}: (first)′·(second) + (first)·(second)′.`);
    return bin('+', bin('*', derive(left, steps), right), bin('*', left, derive(right, steps)));
  }

  if (op === '/') {
    if (!dependsOnX(right)) {
      steps.push(`Constant denominator rule on ${formatExpr(e)}.`);
      return bin('/', derive(left, steps), right);
    }
    steps.push(`Quotient rule on ${formatExpr(e)}: (top′·bottom − top·bottom′) / bottom².`);
    const numerator = bin('-', bin('*', derive(left, steps), right), bin('*', left, derive(right, steps)));
    return bin('/', numerator, bin('^', right, num(2)));
  }

  return derivePower(e, steps);
}

function derivePower(e: Extract<Expr, { kind: 'bin' }>, steps: string[]): Expr {
  const { left: base, right: exponent } = e;
  if (!dependsOnX(exponent)) {
    steps.push(`Power rule on ${formatExpr(e)}: bring the exponent down and reduce it by one.`);
    const reduced = bin('-', exponent, num(1));
    return bin('*', bin('*', exponent, bin('^', base, reduced)), derive(base, steps));
  }
  if (!dependsOnX(base)) {
    steps.push(`Exponential rule on ${formatExpr(e)}: the original power times ln(base) times the exponent’s derivative.`);
    return bin('*', bin('*', e, fn('ln', base)), derive(exponent, steps));
  }
  steps.push(`Logarithmic differentiation on ${formatExpr(e)}: write it as e^(exponent·ln base) and differentiate.`);
  const inner = bin('+', bin('*', derive(exponent, steps), fn('ln', base)), bin('*', exponent, bin('/', derive(base, steps), base)));
  return bin('*', e, inner);
}

export function differentiate(e: Expr): Derivation {
  const steps: string[] = [];
  const expr = simplify(derive(e, steps));
  return { expr, steps };
}

/** Derivatives of order 1..order, each simplified; the steps belong to the whole chain. */
export function higherDerivatives(e: Expr, order: number): Derivation[] {
  const result: Derivation[] = [];
  let current = e;
  for (let i = 0; i < order; i++) {
    const next = differentiate(current);
    result.push(next);
    current = next.expr;
  }
  return result;
}
