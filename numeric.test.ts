import { describe, expect, it } from 'vitest';
import {
  cAbs,
  cArg,
  cCos,
  cCosh,
  cDiv,
  cExp,
  cLog,
  cMul,
  cNthRoots,
  cPow,
  cSin,
  cSinh,
  cTan,
  cTanh,
  complex,
  isApproximateRoot,
  polynomialRoots,
  cAdd,
  cSub,
  type Complex,
} from './numeric';

const EPS = 1e-10;
const near = (a: Complex, b: Complex) => Math.hypot(a.re - b.re, a.im - b.im) < EPS;
const I = complex(0, 1);

describe('numeric complex arithmetic', () => {
  it('gives i squared equal to -1', () => {
    expect(near(cMul(I, I), complex(-1))).toBe(true);
  });

  it('finds modulus and principal argument', () => {
    expect(cAbs(complex(3, 4))).toBeCloseTo(5, 12);
    expect(cArg(complex(-1, 0))).toBeCloseTo(Math.PI, 12);
    expect(cArg(complex(-1, -0))).toBeCloseTo(Math.PI, 12);
    expect(cArg(complex(0, -1))).toBeCloseTo(-Math.PI / 2, 12);
    expect(cArg(complex(1, 1))).toBeCloseTo(Math.PI / 4, 12);
  });

  it('refuses the argument and logarithm of zero', () => {
    expect(() => cArg(complex(0))).toThrow(/argument of 0/);
    expect(() => cLog(complex(0))).toThrow(/logarithm of 0/);
  });

  it('refuses division by zero numerically', () => {
    expect(() => cDiv(complex(1), complex(0))).toThrow(/Division by zero/);
  });

  it('satisfies e^(i pi) = -1', () => {
    expect(near(cExp(complex(0, Math.PI)), complex(-1))).toBe(true);
  });

  it('matches Euler form for any angle', () => {
    const theta = 0.7;
    const value = cExp(complex(0, theta));
    expect(value.re).toBeCloseTo(Math.cos(theta), 12);
    expect(value.im).toBeCloseTo(Math.sin(theta), 12);
  });

  it('uses the principal logarithm with a branch cut on the negative axis', () => {
    expect(near(cLog(complex(-1)), complex(0, Math.PI))).toBe(true);
    expect(near(cLog(I), complex(0, Math.PI / 2))).toBe(true);
    expect(near(cLog(complex(1)), complex(0))).toBe(true);
    const justBelow = cLog(complex(-1, -1e-9));
    expect(justBelow.im).toBeLessThan(0);
  });

  it('takes principal powers', () => {
    expect(near(cPow(complex(-1), complex(0.5)), I)).toBe(true);
    expect(near(cPow(complex(0), complex(2)), complex(0))).toBe(true);
    expect(near(cPow(complex(0), complex(0)), complex(1))).toBe(true);
    expect(() => cPow(complex(0), complex(-1))).toThrow(/undefined/);
  });

  it('returns n distinct nth roots that satisfy r^n = z', () => {
    const z = complex(-8, 0);
    const roots = cNthRoots(z, 3);
    expect(roots).toHaveLength(3);
    for (const root of roots) {
      let power = complex(1);
      for (let k = 0; k < 3; k++) power = cMul(power, root);
      expect(near(power, z)).toBe(true);
    }
    expect(near(roots[0] as Complex, complex(1, Math.sqrt(3)))).toBe(true);
  });

  it('gives the single root 0 for z = 0', () => {
    expect(cNthRoots(complex(0), 5)).toEqual([complex(0)]);
  });
});

describe('complex trigonometric and hyperbolic functions', () => {
  const sample = complex(0.3, 0.7);

  it('satisfies sin^2 + cos^2 = 1', () => {
    const total = cAdd(cMul(cSin(sample), cSin(sample)), cMul(cCos(sample), cCos(sample)));
    expect(near(total, complex(1))).toBe(true);
  });

  it('satisfies cosh^2 - sinh^2 = 1', () => {
    const total = cSub(cMul(cCosh(sample), cCosh(sample)), cMul(cSinh(sample), cSinh(sample)));
    expect(near(total, complex(1))).toBe(true);
  });

  it('gives sin(iy) = i sinh y and cos(iy) = cosh y', () => {
    expect(near(cSin(complex(0, 1)), complex(0, Math.sinh(1)))).toBe(true);
    expect(near(cCos(complex(0, 1)), complex(Math.cosh(1)))).toBe(true);
  });

  it('defines tan and tanh as ratios', () => {
    expect(near(cTan(sample), cDiv(cSin(sample), cCos(sample)))).toBe(true);
    expect(near(cTanh(sample), cDiv(cSinh(sample), cCosh(sample)))).toBe(true);
  });

  it('matches e^(iz) = cos z + i sin z', () => {
    const left = cExp(cMul(I, sample));
    const right = cAdd(cCos(sample), cMul(I, cSin(sample)));
    expect(near(left, right)).toBe(true);
  });
});

describe('polynomial roots', () => {
  it('finds i and -i for z^2 + 1', () => {
    const roots = polynomialRoots([complex(1), complex(0), complex(1)]);
    const sorted = roots.map((root) => root.im).sort((a, b) => a - b);
    expect(sorted[0]).toBeCloseTo(-1, 9);
    expect(sorted[1]).toBeCloseTo(1, 9);
    for (const root of roots) expect(isApproximateRoot([complex(1), complex(0), complex(1)], root)).toBe(true);
  });

  it('finds three cube roots of unity', () => {
    const coefficients = [complex(1), complex(0), complex(0), complex(-1)];
    const roots = polynomialRoots(coefficients);
    expect(roots).toHaveLength(3);
    for (const root of roots) {
      expect(cAbs(root)).toBeCloseTo(1, 9);
      expect(isApproximateRoot(coefficients, root)).toBe(true);
    }
  });
});
