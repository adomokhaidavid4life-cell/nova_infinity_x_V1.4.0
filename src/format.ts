import { formatNumber, formatRational } from '@/math/format';
import type { Expr } from './expr';

const PREC_SUM = 1;
const PREC_PRODUCT = 2;
const PREC_NEGATE = 3;
const PREC_POWER = 4;
const PREC_ATOM = 5;

function precedence(e: Expr): number {
  switch (e.kind) {
    case 'bin':
      if (e.op === '+' || e.op === '-') return PREC_SUM;
      if (e.op === '^') return PREC_POWER;
      return PREC_PRODUCT;
    case 'neg':
      return PREC_NEGATE;
    case 'num':
      return e.value.numerator < 0n ? PREC_NEGATE : PREC_ATOM;
    default:
      return PREC_ATOM;
  }
}

function wrap(text: string, inner: Expr, minimum: number): string {
  return precedence(inner) < minimum ? `(${text})` : text;
}

export function formatExpr(e: Expr): string {
  switch (e.kind) {
    case 'num':
      return formatRational(e.value);
    case 'const':
      return e.name === 'pi' ? 'π' : 'e';
    case 'var':
      return 'x';
    case 'neg':
      return `−${wrap(formatExpr(e.arg), e.arg, PREC_NEGATE)}`;
    case 'fn':
      return `${e.name}(${formatExpr(e.arg)})`;
    case 'bin':
      return formatBinary(e.op, e.left, e.right);
  }
}

function formatBinary(op: '+' | '-' | '*' | '/' | '^', left: Expr, right: Expr): string {
  if (op === '+') {
    if (right.kind === 'neg') return `${wrap(formatExpr(left), left, PREC_SUM)} − ${wrap(formatExpr(right.arg), right.arg, PREC_PRODUCT)}`;
    return `${wrap(formatExpr(left), left, PREC_SUM)} + ${wrap(formatExpr(right), right, PREC_PRODUCT)}`;
  }
  if (op === '-') return `${wrap(formatExpr(left), left, PREC_SUM)} − ${wrap(formatExpr(right), right, PREC_PRODUCT)}`;
  if (op === '*') return `${wrap(formatExpr(left), left, PREC_PRODUCT)}·${wrap(formatExpr(right), right, PREC_POWER)}`;
  if (op === '/') return `${wrap(formatExpr(left), left, PREC_PRODUCT)}/${wrap(formatExpr(right), right, PREC_POWER)}`;
  if (right.kind === 'num' && right.value.denominator === 2n && right.value.numerator === 1n) {
    return `√(${formatExpr(left)})`;
  }
  const exponent = right.kind === 'num' || right.kind === 'var' || right.kind === 'const' || right.kind === 'fn'
    ? formatExpr(right)
    : `(${formatExpr(right)})`;
  return `${wrap(formatExpr(left), left, PREC_ATOM)}^${exponent}`;
}

export function formatApprox(value: number): string {
  if (Number.isNaN(value)) return 'undefined';
  if (value === Infinity) return '+∞';
  if (value === -Infinity) return '−∞';
  return formatNumber(value);
}
