import { AlgebraError } from './errors';
import {
  constantPoly,
  fromCoefficients,
  isZeroPoly,
  isZeroRat,
  must,
  mulPoly,
  ONE,
  ratMul,
  ratSub,
  toCoefficients,
  variablesOf,
  ZERO,
  type Poly,
} from './polynomial';
import { createRational, divideRational, type Rational } from '@/math/rational';

export interface RatioExpr {
  readonly num: Poly;
  readonly den: Poly;
}

export function ratDiv(a: Rational, b: Rational): Rational {
  return must(divideRational(a, b));
}

export function divideCoefficients(
  dividend: readonly Rational[],
  divisor: readonly Rational[]
): { quotient: Rational[]; remainder: Rational[] } {
  const remainder = [...dividend];
  const divisorDegree = divisor.length - 1;
  const lead = divisor[divisorDegree];
  const quotient: Rational[] = Array.from({ length: Math.max(remainder.length - divisorDegree, 1) }, () => ZERO);
  for (let degree = remainder.length - 1; degree >= divisorDegree; degree--) {
    const factor = ratDiv(remainder[degree], lead);
    quotient[degree - divisorDegree] = factor;
    for (let j = 0; j <= divisorDegree; j++) {
      remainder[degree - divisorDegree + j] = ratSub(remainder[degree - divisorDegree + j], ratMul(factor, divisor[j]));
    }
  }
  return { quotient, remainder: trimCoefficients(remainder.slice(0, Math.max(divisorDegree, 0))) };
}

export function trimCoefficients(coefs: readonly Rational[]): Rational[] {
  let end = coefs.length;
  while (end > 0 && isZeroRat(coefs[end - 1])) end--;
  return coefs.slice(0, end);
}

function univariateGcd(a: Poly, b: Poly, name: string): Poly {
  let x = toCoefficients(a, name);
  let y = toCoefficients(b, name);
  while (y.length > 0) {
    const { remainder } = divideCoefficients(x, y);
    x = y;
    y = trimCoefficients(remainder);
  }
  return fromCoefficients(makeMonic(x), name);
}

function makeMonic(coefs: readonly Rational[]): Rational[] {
  const trimmed = trimCoefficients(coefs);
  if (trimmed.length === 0) return [];
  const lead = trimmed[trimmed.length - 1];
  return trimmed.map((c) => ratDiv(c, lead));
}

function leadingPositive(ratio: RatioExpr): RatioExpr {
  const lead = ratio.den.terms[0]?.coef ?? ONE;
  if (lead.numerator >= 0n) return ratio;
  return { num: scalePoly(ratio.num, -1n), den: scalePoly(ratio.den, -1n) };
}

function scalePoly(poly: Poly, factor: bigint): Poly {
  const scaled = poly.terms.map((term) => ({
    coef: must(createRational(term.coef.numerator * factor, term.coef.denominator)),
    powers: term.powers,
  }));
  return { terms: scaled };
}

export function simplifyRatio(ratio: RatioExpr): RatioExpr {
  if (isZeroPoly(ratio.num)) return { num: constantPoly(ZERO), den: constantPoly(ONE) };
  if (isZeroPoly(ratio.den)) throw new AlgebraError('Division by zero', 'domain');
  const names = [...new Set([...variablesOf(ratio.num), ...variablesOf(ratio.den)])];
  if (names.length === 0) {
    return { num: constantPoly(ratDiv(ratio.num.terms[0].coef, ratio.den.terms[0].coef)), den: constantPoly(ONE) };
  }
  if (variablesOf(ratio.den).length === 0) {
    const scale = ratDiv(ONE, ratio.den.terms[0].coef);
    return leadingPositive({ num: mulPoly(ratio.num, constantPoly(scale)), den: constantPoly(ONE) });
  }
  if (names.length > 1) return leadingPositive(ratio);
  const [name] = names;
  const gcd = univariateGcd(ratio.num, ratio.den, name);
  if (degreeOf(gcd) === 0) return leadingPositive(ratio);
  const num = divideExact(ratio.num, gcd, name);
  const den = divideExact(ratio.den, gcd, name);
  return leadingPositive({ num, den });
}

function degreeOf(poly: Poly): number {
  return poly.terms.reduce((max, term) => Math.max(max, Object.values(term.powers).reduce((s, p) => s + p, 0)), 0);
}

function divideExact(poly: Poly, divisor: Poly, name: string): Poly {
  const { quotient } = divideCoefficients(toCoefficients(poly, name), toCoefficients(divisor, name));
  return fromCoefficients(trimCoefficients(quotient), name);
}
