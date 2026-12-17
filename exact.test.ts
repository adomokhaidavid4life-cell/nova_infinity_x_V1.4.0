import { describe, expect, it } from 'vitest';
import {
  G_ONE,
  gAdd,
  gConj,
  gDiv,
  gMul,
  gNormSquared,
  gPowInt,
  gSqrt,
  gaussian,
  rat,
} from './exact';
import { formatExactComplex } from './format';
import { parseComplex } from './parse';

const i = gaussian(rat(0n), rat(1n));
const z = (re: bigint, im: bigint) => gaussian(rat(re), rat(im));

describe('exact Gaussian rationals', () => {
  it('gives i squared equal to -1', () => {
    expect(gMul(i, i)).toEqual(z(-1n, 0n));
  });

  it('gives z times its conjugate equal to |z|^2', () => {
    const value = z(3n, 4n);
    expect(gMul(value, gConj(value))).toEqual(gaussian(rat(25n), rat(0n)));
    expect(gNormSquared(value)).toEqual(rat(25n));
  });

  it('adds, multiplies, and divides exactly', () => {
    expect(gAdd(z(3n, 4n), z(1n, -2n))).toEqual(z(4n, 2n));
    expect(gMul(z(3n, 4n), z(1n, -2n))).toEqual(z(11n, -2n));
    expect(gDiv(z(3n, 4n), z(1n, -2n))).toEqual(z(-1n, 2n));
  });

  it('raises to integer powers exactly, including negative powers', () => {
    const onePlusI = z(1n, 1n);
    expect(gPowInt(onePlusI, 2)).toEqual(z(0n, 2n));
    expect(gPowInt(onePlusI, 8)).toEqual(z(16n, 0n));
    expect(gPowInt(onePlusI, -2)).toEqual(gaussian(rat(0n), rat(-1n, 2n)));
    expect(gPowInt(i, 4)).toEqual(G_ONE);
    expect(gPowInt(z(0n, 0n), 0)).toEqual(G_ONE);
  });

  it('refuses division by zero', () => {
    expect(() => gDiv(z(1n, 0n), z(0n, 0n))).toThrow(/Division by zero/);
    expect(() => gPowInt(z(0n, 0n), -1)).toThrow(/negative power/);
  });

  it('takes exact square roots when they exist', () => {
    expect(gSqrt(z(3n, 4n))).toEqual(z(2n, 1n));
    expect(gSqrt(z(-4n, 0n))).toEqual(z(0n, 2n));
    expect(gSqrt(z(-1n, 0n))).toEqual(i);
    expect(gSqrt(z(0n, 2n))).toEqual(z(1n, 1n));
    expect(gSqrt(z(0n, -2n))).toEqual(z(1n, -1n));
  });

  it('returns null when no exact square root exists', () => {
    expect(gSqrt(z(2n, 0n))).toBeNull();
    expect(gSqrt(z(1n, 1n))).toBeNull();
  });

  it('writes exact values in readable form', () => {
    expect(formatExactComplex(z(3n, 4n))).toBe('3 + 4i');
    expect(formatExactComplex(z(3n, -4n))).toBe('3 - 4i');
    expect(formatExactComplex(z(0n, -1n))).toBe('-i');
    expect(formatExactComplex(z(0n, 0n))).toBe('0');
    expect(formatExactComplex(gaussian(rat(-3n, 4n), rat(-2n)))).toBe('-3/4 - 2i');
    expect(formatExactComplex(z(5n, 0n))).toBe('5');
  });

  it('parses complex text in the a + bi form', () => {
    expect(parseComplex('3 + 4i')).toEqual(z(3n, 4n));
    expect(parseComplex('-2i')).toEqual(z(0n, -2n));
    expect(parseComplex('i')).toEqual(i);
    expect(parseComplex('-i')).toEqual(z(0n, -1n));
    expect(parseComplex('5')).toEqual(z(5n, 0n));
    expect(parseComplex('1+i')).toEqual(z(1n, 1n));
    expect(parseComplex('2.5 - 0.5i')).toEqual(gaussian(rat(5n, 2n), rat(-1n, 2n)));
    expect(parseComplex('3/4 + 1/2 i')).toEqual(gaussian(rat(3n, 4n), rat(1n, 2n)));
    expect(parseComplex('z = 2*i')).toEqual(z(0n, 2n));
  });

  it('rejects text that is not a complex number', () => {
    expect(() => parseComplex('abc')).toThrow(/complex number/);
    expect(() => parseComplex('')).toThrow(/complex number/);
    expect(() => parseComplex('3 +')).toThrow(/complex number/);
    expect(() => parseComplex('1/0')).toThrow(/denominator/);
  });
});
