import { formatNumber } from '@/math/format';
import { type Rational } from '@/math/rational';
import { type Root, rootValue } from './roots';
import { approxRat, type Poly, type Term } from './polynomial';
import { type RatioExpr } from './ratio';

export function formatRational(value: Rational): string {
  return value.denominator === 1n ? value.numerator.toString() : `${value.numerator}/${value.denominator}`;
}

function formatMagnitude(value: Rational): string {
  const abs = value.numerator < 0n ? { numerator: -value.numerator, denominator: value.denominator } : value;
  return abs.denominator === 1n ? abs.numerator.toString() : `(${abs.numerator}/${abs.denominator})`;
}

function monomial(term: Term): string {
  return Object.keys(term.powers)
    .sort()
    .map((name) => (term.powers[name] === 1 ? name : `${name}^${term.powers[name]}`))
    .join('');
}

export function formatPoly(poly: Poly): string {
  if (poly.terms.length === 0) return '0';
  return poly.terms
    .map((term, index) => {
      const negative = term.coef.numerator < 0n;
      const mono = monomial(term);
      const absCoef = term.coef.numerator < 0n ? { numerator: -term.coef.numerator, denominator: term.coef.denominator } : term.coef;
      const isOne = absCoef.numerator === 1n && absCoef.denominator === 1n;
      const body = mono === '' ? formatMagnitude(absCoef) : isOne ? mono : `${formatMagnitude(absCoef)}${mono}`;
      if (index === 0) return negative ? `-${body}` : body;
      return `${negative ? ' - ' : ' + '}${body}`;
    })
    .join('');
}

export function formatRatio(ratio: RatioExpr): string {
  const denominator = ratio.den.terms[0];
  const isWhole =
    ratio.den.terms.length === 1 &&
    Object.keys(denominator.powers).length === 0 &&
    denominator.coef.numerator === 1n &&
    denominator.coef.denominator === 1n;
  if (isWhole) return formatPoly(ratio.num);
  const top = ratio.num.terms.length > 1 ? `(${formatPoly(ratio.num)})` : formatPoly(ratio.num);
  const bottom = ratio.den.terms.length > 1 ? `(${formatPoly(ratio.den)})` : formatPoly(ratio.den);
  return `${top}/${bottom}`;
}

export function formatRoot(root: Root): string {
  if (!root.exact) return formatNumber(root.value);
  if (root.b.numerator === 0n) return formatRational(root.a);
  const coefficient = root.b.numerator < 0n ? { numerator: -root.b.numerator, denominator: root.b.denominator } : root.b;
  const radical = coefficient.numerator === 1n && coefficient.denominator === 1n ? '' : formatMagnitude(coefficient);
  const sign = root.b.numerator < 0n ? '-' : '+';
  const radicalText = `${radical}√${root.radicand}`;
  if (root.a.numerator === 0n) return root.b.numerator < 0n ? `-${radicalText}` : radicalText;
  return `${formatRational(root.a)} ${sign} ${radicalText}`;
}

export function formatApprox(root: Root): string {
  return formatNumber(rootValue(root));
}

export function formatDecimal(value: Rational): string {
  return formatNumber(approxRat(value));
}
