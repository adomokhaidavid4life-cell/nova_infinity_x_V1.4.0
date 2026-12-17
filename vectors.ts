import { MathError } from '@/math/errors';
import { createRational, type Rational } from '@/math/rational';
import { ZERO, isZero, rAdd, rDiv, rMul, rNeg, rSub, toNumber } from './entries';
import { nullspaceBasis, eliminate } from './elimination';
import { type Matrix, type Vector } from './matrix';

export function requireSameLength(u: Vector, v: Vector, what: string): void {
  if (u.length !== v.length) {
    throw new MathError(`${what} needs vectors with the same number of entries, but u has ${u.length} and v has ${v.length}.`, 'domain');
  }
}

export function requireThreeDimensions(u: Vector, v: Vector, what: string): void {
  if (u.length !== 3 || v.length !== 3) {
    throw new MathError(`${what} is defined only in three dimensions, so both vectors need exactly 3 entries.`, 'domain');
  }
}

export function vectorAdd(u: Vector, v: Vector): Vector {
  return u.map((x, i) => rAdd(x, v[i] ?? ZERO));
}

export function vectorSubtract(u: Vector, v: Vector): Vector {
  return u.map((x, i) => rSub(x, v[i] ?? ZERO));
}

export function vectorScale(k: Rational, u: Vector): Vector {
  return u.map((x) => rMul(k, x));
}

export function dot(u: Vector, v: Vector): Rational {
  return u.reduce((sum, x, i) => rAdd(sum, rMul(x, v[i] ?? ZERO)), ZERO);
}

export function cross(u: Vector, v: Vector): Vector {
  const [u0 = ZERO, u1 = ZERO, u2 = ZERO] = u;
  const [v0 = ZERO, v1 = ZERO, v2 = ZERO] = v;
  return [
    rSub(rMul(u1, v2), rMul(u2, v1)),
    rSub(rMul(u2, v0), rMul(u0, v2)),
    rSub(rMul(u0, v1), rMul(u1, v0)),
  ];
}

export const isZeroVector = (u: Vector): boolean => u.every(isZero);

function integerSquareRoot(n: bigint): bigint | null {
  if (n < 0n) return null;
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x * x === n ? x : null;
}

export function exactSqrt(r: Rational): Rational | null {
  const top = integerSquareRoot(r.numerator);
  const bottom = integerSquareRoot(r.denominator);
  if (top === null || bottom === null) return null;
  return createRational(top, bottom);
}

export interface Magnitude {
  exact: Rational | null;
  approximate: number;
}

export function magnitude(u: Vector): Magnitude {
  const squared = dot(u, u);
  return { exact: exactSqrt(squared), approximate: Math.sqrt(toNumber(squared)) };
}

export interface UnitVector {
  exact: Vector | null;
  approximate: number[];
}

export function unitVector(u: Vector): UnitVector {
  if (isZeroVector(u)) {
    throw new MathError('The zero vector has no direction, so it cannot be normalized.', 'domain');
  }
  const length = magnitude(u);
  const approximate = u.map((x) => toNumber(x) / length.approximate);
  return {
    exact: length.exact ? u.map((x) => rDiv(x, length.exact as Rational)) : null,
    approximate,
  };
}

const KNOWN_COSINES: [Rational, string, number][] = [
  [ZERO, 'π/2', Math.PI / 2],
  [{ numerator: 1n, denominator: 1n }, '0', 0],
  [{ numerator: -1n, denominator: 1n }, 'π', Math.PI],
  [{ numerator: 1n, denominator: 2n }, 'π/3', Math.PI / 3],
  [{ numerator: -1n, denominator: 2n }, '2π/3', (2 * Math.PI) / 3],
];

export interface Angle {
  radians: number;
  exactLabel: string | null;
}

export function angleBetween(u: Vector, v: Vector): Angle {
  if (isZeroVector(u) || isZeroVector(v)) {
    throw new MathError('The angle is undefined when one of the vectors is the zero vector.', 'domain');
  }
  const product = dot(u, v);
  if (isZero(product)) return { radians: Math.PI / 2, exactLabel: 'π/2' };

  const cosineSquared = rDiv(rMul(product, product), rMul(dot(u, u), dot(v, v)));
  const root = exactSqrt(cosineSquared);
  if (root) {
    const cosine = product.numerator < 0n ? rNeg(root) : root;
    const known = KNOWN_COSINES.find(([value]) => value.numerator === cosine.numerator && value.denominator === cosine.denominator);
    if (known) return { radians: known[2], exactLabel: known[1] };
    return { radians: Math.acos(toNumber(cosine)), exactLabel: null };
  }
  const cosine = toNumber(product) / Math.sqrt(toNumber(dot(u, u)) * toNumber(dot(v, v)));
  return { radians: Math.acos(Math.min(1, Math.max(-1, cosine))), exactLabel: null };
}

export interface Projection {
  projection: Vector;
  orthogonal: Vector;
  coefficient: Rational;
}

export function projection(u: Vector, v: Vector): Projection {
  const vv = dot(v, v);
  if (isZero(vv)) throw new MathError('Cannot project onto the zero vector.', 'domain');
  const coefficient = rDiv(dot(u, v), vv);
  const onto = vectorScale(coefficient, v);
  return { projection: onto, orthogonal: vectorSubtract(u, onto), coefficient };
}

function columnsMatrix(vectors: Vector[]): Matrix {
  const dimension = vectors[0]?.length ?? 0;
  return Array.from({ length: dimension }, (_, i) => vectors.map((v) => v[i] ?? ZERO));
}

export interface Independence {
  independent: boolean;
  rank: number;
  relation: Vector | null;
}

export function independence(vectors: Vector[]): Independence {
  const basis = nullspaceBasis(columnsMatrix(vectors));
  if (basis.length === 0) return { independent: true, rank: vectors.length, relation: null };
  return { independent: false, rank: vectors.length - basis.length, relation: basis[0] ?? null };
}

export function basisOf(vectors: Vector[]): Vector[] {
  const { pivots } = eliminate(columnsMatrix(vectors), true);
  return pivots.map((j) => vectors[j] ?? []);
}

export function vectorRelationText(relation: Vector, names: string[]): string {
  return relation.map((c, i) => `${c.denominator === 1n ? c.numerator : `(${c.numerator}/${c.denominator})`}·${names[i] ?? ''}`).join(' + ') + ' = 0';
}
