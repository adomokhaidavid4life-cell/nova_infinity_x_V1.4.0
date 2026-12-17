import { type Rational } from '@/math/rational';
import { AlgebraError } from './errors';
import { analyseRoots } from './roots';
import { formatPoly, formatRational } from './format';
import { divideCoefficients, ratDiv } from './ratio';
import {
  fromCoefficients,
  isZeroRat,
  ONE,
  ratAdd,
  ratMul,
  toCoefficients,
  variablesOf,
  ZERO,
  constantPoly,
  type Poly,
} from './polynomial';

export interface FactorResult {
  readonly text: string;
  readonly complete: boolean;
}

function multiplyCoefs(a: readonly Rational[], b: readonly Rational[]): Rational[] {
  const out: Rational[] = Array.from({ length: a.length + b.length - 1 }, () => ZERO);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = ratAdd(out[i + j], ratMul(x, y)))));
  return out;
}

function linearFactor(numerator: bigint, denominator: bigint, name: string): { coefs: Rational[]; lead: Rational; text: string } {
  const coefs = [{ numerator: -numerator, denominator }, ONE];
  const lead = { numerator: denominator, denominator: 1n };
  if (numerator === 0n) return { coefs, lead, text: name };
  const sign = numerator < 0n ? '+' : '-';
  const magnitude = numerator < 0n ? -numerator : numerator;
  const text = denominator === 1n ? `(${name} ${sign} ${magnitude})` : `(${denominator}${name} ${sign} ${magnitude})`;
  return { coefs, lead, text };
}

export function factorPolynomial(poly: Poly): FactorResult {
  const names = variablesOf(poly);
  if (names.length > 1) throw new AlgebraError('Factoring works on one variable at a time', 'unsupported');
  if (names.length === 0) return { text: formatPoly(poly), complete: true };
  const name = names[0];
  const coefs = toCoefficients(poly, name);
  const analysis = analyseRoots(coefs);

  let product: Rational[] = [ONE];
  let scalar = coefs[coefs.length - 1];
  const parts: string[] = [];
  for (const entry of analysis.roots) {
    const root = entry.root;
    if (!root.exact) continue;
    if (root.b.numerator === 0n) {
      const linear = linearFactor(root.a.numerator, root.a.denominator, name);
      for (let i = 0; i < entry.multiplicity; i++) {
        product = multiplyCoefs(product, linear.coefs);
        parts.push(linear.text);
        scalar = ratDiv(scalar, linear.lead);
      }
    } else if (root.b.numerator > 0n) {
      const { a, b, radicand } = { a: root.a, b: root.b, radicand: root.radicand };
      const squared = ratMul(a, a);
      const offsetSquare = ratAdd(squared, { numerator: -(b.numerator * b.numerator * radicand), denominator: b.denominator * b.denominator });
      const quadratic = [offsetSquare, { numerator: -2n * a.numerator, denominator: a.denominator }, ONE];
      product = multiplyCoefs(product, quadratic);
      parts.push(`(${formatPoly(fromCoefficients(quadratic, name))})`);
    }
  }

  const leftover = divideCoefficients(coefs, product).quotient;
  const leftoverDegree = leftover.length - 1;
  if (leftoverDegree >= 1 && !isZeroRat(leftover[leftoverDegree])) {
    const lead = leftover[leftoverDegree];
    const monic = leftover.map((c) => ratDiv(c, lead));
    parts.push(`(${formatPoly(fromCoefficients(monic, name))})`);
  }

  const prefix = scalar.numerator === 1n && scalar.denominator === 1n ? '' : scalar.numerator === -1n && scalar.denominator === 1n ? '-' : scalar.denominator === 1n ? formatRational(scalar) : `(${formatRational(scalar)})`;
  const body = parts.length === 0 ? formatPoly(constantPoly(scalar)) : parts.join('');
  return { text: `${prefix}${body}`, complete: analysis.exact };
}
