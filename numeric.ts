import { MathError } from '@/math/errors';
import { rToNumber, type GaussianRational } from './exact';

export interface Complex {
  readonly re: number;
  readonly im: number;
}

export type TrigFunction = 'exp' | 'sin' | 'cos' | 'tan' | 'sinh' | 'cosh' | 'tanh';

const NEAR_ZERO = 1e-12;

export function complex(re: number, im = 0): Complex {
  return { re: re + 0, im: im + 0 };
}

export const C_ZERO = complex(0);
export const C_ONE = complex(1);

export function toComplex(value: GaussianRational): Complex {
  return complex(rToNumber(value.re), rToNumber(value.im));
}

export function isNearZero(z: Complex): boolean {
  return Math.hypot(z.re, z.im) < NEAR_ZERO;
}

export function cAdd(a: Complex, b: Complex): Complex {
  return complex(a.re + b.re, a.im + b.im);
}

export function cSub(a: Complex, b: Complex): Complex {
  return complex(a.re - b.re, a.im - b.im);
}

export function cMul(a: Complex, b: Complex): Complex {
  return complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
}

export function cDiv(a: Complex, b: Complex): Complex {
  if (isNearZero(b)) throw new MathError('Division by zero: the divisor cannot be 0', 'domain');
  const scale = b.re * b.re + b.im * b.im;
  return complex((a.re * b.re + a.im * b.im) / scale, (a.im * b.re - a.re * b.im) / scale);
}

export function cConj(a: Complex): Complex {
  return complex(a.re, -a.im);
}

export function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function cArg(a: Complex): number {
  if (isNearZero(a)) throw new MathError('The argument of 0 is undefined', 'domain');
  return Math.atan2(a.im, a.re);
}

export function cExp(a: Complex): Complex {
  const scale = Math.exp(a.re);
  return complex(scale * Math.cos(a.im), scale * Math.sin(a.im));
}

export function cLog(a: Complex): Complex {
  if (isNearZero(a)) throw new MathError('The logarithm of 0 is undefined, because no power of e equals 0', 'domain');
  return complex(Math.log(cAbs(a)), cArg(a));
}

export function cPow(z: Complex, w: Complex): Complex {
  if (isNearZero(z)) {
    if (isNearZero(w)) return C_ONE;
    if (w.re > 0 && Math.abs(w.im) < NEAR_ZERO) return C_ZERO;
    throw new MathError('This power of 0 is undefined', 'domain');
  }
  return cExp(cMul(w, cLog(z)));
}

export function cNthRoots(z: Complex, n: number): Complex[] {
  if (isNearZero(z)) return [C_ZERO];
  const radius = Math.pow(cAbs(z), 1 / n);
  const angle = Math.atan2(z.im, z.re);
  return Array.from({ length: n }, (_, k) => {
    const theta = (angle + 2 * Math.PI * k) / n;
    return complex(radius * Math.cos(theta), radius * Math.sin(theta));
  });
}

export function cSin(z: Complex): Complex {
  return complex(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
}

export function cCos(z: Complex): Complex {
  return complex(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
}

export function cSinh(z: Complex): Complex {
  return complex(Math.sinh(z.re) * Math.cos(z.im), Math.cosh(z.re) * Math.sin(z.im));
}

export function cCosh(z: Complex): Complex {
  return complex(Math.cosh(z.re) * Math.cos(z.im), Math.sinh(z.re) * Math.sin(z.im));
}

export function cTan(z: Complex): Complex {
  return cDiv(cSin(z), cCos(z));
}

export function cTanh(z: Complex): Complex {
  return cDiv(cSinh(z), cCosh(z));
}

export const COMPLEX_FUNCTIONS: Record<TrigFunction, (z: Complex) => Complex> = {
  exp: cExp,
  sin: cSin,
  cos: cCos,
  tan: cTan,
  sinh: cSinh,
  cosh: cCosh,
  tanh: cTanh,
};

export function evaluatePolynomial(coefficients: readonly Complex[], z: Complex): Complex {
  return coefficients.reduce((total, coefficient) => cAdd(cMul(total, z), coefficient), C_ZERO);
}

export function isApproximateRoot(coefficients: readonly Complex[], z: Complex): boolean {
  const value = evaluatePolynomial(coefficients, z);
  const degree = coefficients.length - 1;
  const scale = coefficients.reduce(
    (sum, coefficient, index) => sum + cAbs(coefficient) * Math.max(1, Math.pow(cAbs(z), degree - index)),
    0
  );
  return cAbs(value) <= 1e-9 * scale;
}

/** Durand-Kerner iteration. Coefficients are highest power first. Returns approximate roots. */
export function polynomialRoots(coefficients: readonly Complex[]): Complex[] {
  const leading = coefficients[0];
  const monic = coefficients.map((coefficient) => cDiv(coefficient, leading));
  const degree = monic.length - 1;
  if (degree < 1) return [];

  const seed = complex(0.4, 0.9);
  let roots: Complex[] = [];
  let power = C_ONE;
  for (let k = 0; k < degree; k++) {
    roots.push(power);
    power = cMul(power, seed);
  }

  for (let iteration = 0; iteration < 1000; iteration++) {
    let largestMove = 0;
    const current = roots;
    roots = current.map((root, i) => {
      let denominator = C_ONE;
      current.forEach((other, j) => {
        if (j !== i) denominator = cMul(denominator, cSub(root, other));
      });
      if (isNearZero(denominator)) denominator = complex(NEAR_ZERO);
      const step = cDiv(evaluatePolynomial(monic, root), denominator);
      largestMove = Math.max(largestMove, cAbs(step));
      return cSub(root, step);
    });
    if (largestMove < 1e-13) break;
  }
  return roots;
}
