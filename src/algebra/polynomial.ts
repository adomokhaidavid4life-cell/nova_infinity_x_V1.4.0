import { addRational, createRational, multiplyRational, negateRational, subtractRational, type Rational } from '@/math/rational';
import { AlgebraError } from './errors';

export type Powers = Readonly<Record<string, number>>;

export interface Term {
  readonly coef: Rational;
  readonly powers: Powers;
}

export interface Poly {
  readonly terms: readonly Term[];
}

export const ZERO: Rational = { numerator: 0n, denominator: 1n };
export const ONE: Rational = { numerator: 1n, denominator: 1n };

export function must(value: Rational | null): Rational {
  if (value === null) throw new AlgebraError('These numbers are too large to keep exact', 'unsupported');
  return value;
}

export function rat(n: bigint, d = 1n): Rational {
  return must(createRational(n, d));
}

export function ratAdd(a: Rational, b: Rational): Rational {
  return must(addRational(a, b));
}

export function ratSub(a: Rational, b: Rational): Rational {
  return must(subtractRational(a, b));
}

export function ratMul(a: Rational, b: Rational): Rational {
  return must(multiplyRational(a, b));
}

export function isZeroRat(a: Rational): boolean {
  return a.numerator === 0n;
}

export function compareRat(a: Rational, b: Rational): number {
  const diff = a.numerator * b.denominator - b.numerator * a.denominator;
  return diff < 0n ? -1 : diff > 0n ? 1 : 0;
}

export function approxRat(a: Rational): number {
  return Number(a.numerator) / Number(a.denominator);
}

function keyOf(powers: Powers): string {
  return Object.keys(powers)
    .sort()
    .map((name) => `${name}^${powers[name]}`)
    .join(',');
}

function totalDegree(powers: Powers): number {
  return Object.values(powers).reduce((sum, p) => sum + p, 0);
}

function compareTerms(a: Term, b: Term): number {
  const degreeDiff = totalDegree(b.powers) - totalDegree(a.powers);
  if (degreeDiff !== 0) return degreeDiff;
  return keyOf(b.powers) < keyOf(a.powers) ? -1 : keyOf(b.powers) > keyOf(a.powers) ? 1 : 0;
}

export function canonical(entries: readonly Term[]): Poly {
  const merged = new Map<string, Term>();
  for (const term of entries) {
    const key = keyOf(term.powers);
    const previous = merged.get(key);
    const coef = previous ? ratAdd(previous.coef, term.coef) : term.coef;
    merged.set(key, { coef, powers: term.powers });
  }
  const terms = [...merged.values()].filter((term) => !isZeroRat(term.coef)).sort(compareTerms);
  return { terms };
}

export const zeroPoly: Poly = { terms: [] };

export function constantPoly(value: Rational): Poly {
  return canonical([{ coef: value, powers: {} }]);
}

export function variablePoly(name: string): Poly {
  return canonical([{ coef: ONE, powers: { [name]: 1 } }]);
}

export function isZeroPoly(poly: Poly): boolean {
  return poly.terms.length === 0;
}

export function variablesOf(poly: Poly): string[] {
  const names = new Set<string>();
  for (const term of poly.terms) for (const name of Object.keys(term.powers)) names.add(name);
  return [...names].sort();
}

export function addPoly(a: Poly, b: Poly): Poly {
  return canonical([...a.terms, ...b.terms]);
}

export function negPoly(a: Poly): Poly {
  return canonical(a.terms.map((term) => ({ coef: must(negateRational(term.coef)), powers: term.powers })));
}

export function subPoly(a: Poly, b: Poly): Poly {
  return addPoly(a, negPoly(b));
}

export function mulPoly(a: Poly, b: Poly): Poly {
  const products: Term[] = [];
  for (const left of a.terms) {
    for (const right of b.terms) {
      const powers: Record<string, number> = { ...left.powers };
      for (const [name, power] of Object.entries(right.powers)) powers[name] = (powers[name] ?? 0) + power;
      products.push({ coef: ratMul(left.coef, right.coef), powers });
    }
  }
  return canonical(products);
}

export function powPoly(base: Poly, exponent: number): Poly {
  let result = constantPoly(ONE);
  for (let i = 0; i < exponent; i++) result = mulPoly(result, base);
  return result;
}

export function degreeIn(poly: Poly, name: string): number {
  return poly.terms.reduce((max, term) => Math.max(max, term.powers[name] ?? 0), 0);
}

export function substitutePoly(poly: Poly, name: string, value: Rational): Poly {
  return canonical(
    poly.terms.map((term) => {
      const { [name]: power = 0, ...rest } = term.powers;
      let coef = term.coef;
      for (let i = 0; i < power; i++) coef = ratMul(coef, value);
      return { coef, powers: rest };
    })
  );
}

export function toCoefficients(poly: Poly, name: string): Rational[] {
  const vars = variablesOf(poly);
  if (vars.some((v) => v !== name)) {
    throw new AlgebraError('This step works on expressions with one variable', 'unsupported');
  }
  const coefs: Rational[] = Array.from({ length: degreeIn(poly, name) + 1 }, () => ZERO);
  for (const term of poly.terms) coefs[term.powers[name] ?? 0] = term.coef;
  return coefs;
}

export function fromCoefficients(coefs: readonly Rational[], name: string): Poly {
  return canonical(coefs.map((coef, power) => ({ coef, powers: power === 0 ? {} : { [name]: power } })));
}

export function evaluateAt(poly: Poly, values: Readonly<Record<string, number>>): number {
  return poly.terms.reduce((sum, term) => {
    let value = approxRat(term.coef);
    for (const [name, power] of Object.entries(term.powers)) value *= (values[name] ?? NaN) ** power;
    return sum + value;
  }, 0);
}
