import type { ResultLine } from '@/algebra';
import { MathError } from '@/math/errors';
import { gaussian, gIsZero, gPowInt, gSqrt, gHasStandardArgument, rat, type GaussianRational } from './exact';
import { formatAngle, formatExactComplex, formatReal } from './format';
import { exactLines, approxLine, pointOf, type ComplexResult } from './result';
import { cAbs, cArg, cExp, cLog, cMul, cNthRoots, complex, toComplex } from './numeric';

const MAX_EXACT_POWER = 1000;

export function runPower(z: GaussianRational, w: GaussianRational): ComplexResult {
  const point = toComplex(z);
  const integerExponent = w.im.numerator === 0n && w.re.denominator === 1n;

  if (integerExponent) {
    const n = Number(w.re.numerator);
    if (Math.abs(n) > MAX_EXACT_POWER) {
      throw new MathError(`Exact integer powers are limited to exponents between −${MAX_EXACT_POWER} and ${MAX_EXACT_POWER}`, 'domain');
    }
    const result = gPowInt(z, n);
    const lines = exactLines(`z^${n}`, result);
    if (!gIsZero(z)) {
      lines.push({ label: 'Modulus |z^n| = |z|^n', value: `≈ ${formatReal(Math.pow(cAbs(point), n))}`, tone: 'approx' });
    }
    return {
      title: `Integer power z^${n}`,
      lines,
      steps: [
        n >= 0
          ? `Raise z to the power ${n} by repeated squaring and multiplication`
          : `Negative power: z^(${n}) = 1 / z^${-n}, found by inverting the positive power`,
        `Result: z^${n} = ${formatExactComplex(result)}`,
        'Each step uses i² = −1, so the answer stays exact',
      ],
      notes: n === 0 ? ['z^0 = 1 for every z ≠ 0. The convention 0^0 = 1 is also used here.'] : [],
      points: [pointOf('z', point, 'input'), pointOf(`z^${n}`, toComplex(result), 'result')],
    };
  }

  if (w.im.numerator === 0n && w.re.numerator === 1n && w.re.denominator === 2n) {
    const root = gSqrt(z);
    if (root) {
      return {
        title: 'Principal square root z^(1/2)',
        lines: exactLines('z^(1/2)', root),
        steps: ['The exponent 1/2 means the principal square root, which has real part ≥ 0'],
        notes: [],
        points: [pointOf('z', point, 'input'), pointOf('z^(1/2)', toComplex(root), 'result')],
      };
    }
  }

  const exponent = toComplex(w);
  const logarithm = cLog(point);
  const scaled = cMul(exponent, logarithm);
  const result = cExp(scaled);
  return {
    title: 'Principal power z^w',
    lines: [approxLine('Principal value of z^w', result)],
    steps: [
      `Principal logarithm: Log z = ${formatReal(logarithm.re)} + ${formatReal(logarithm.im)}i`,
      `Multiply by the exponent: w · Log z = ${formatReal(scaled.re)} + ${formatReal(scaled.im)}i`,
      'Exponentiate: z^w = exp(w · Log z)',
    ],
    notes: [
      'Powers with a non-integer exponent have infinitely many values: z^w = exp(w(Log z + 2πik)) for each integer k. This is the principal value, with k = 0.',
      'The principal value uses the branch cut of Log z along the negative real axis.',
    ],
    points: [pointOf('z', point, 'input'), pointOf('z^w', result, 'result')],
  };
}

export function runRoots(z: GaussianRational, n: number): ComplexResult {
  const point = toComplex(z);
  const standard = gHasStandardArgument(z);
  const points = [pointOf('z', point, 'input')];

  if (n === 2) {
    const root = gSqrt(z);
    if (root) {
      const negative = gaussian(rat(-root.re.numerator, root.re.denominator), rat(-root.im.numerator, root.im.denominator));
      const lines = gIsZero(root)
        ? exactLines('Root (repeated)', root)
        : [...exactLines('Root 1', root), ...exactLines('Root 2', negative)];
      return {
        title: 'Square roots of z',
        lines,
        steps: [
          'The two square roots of z are opposites of each other',
          `The exact square root is ${formatExactComplex(root)}, so the roots are ±(${formatExactComplex(root)})`,
        ],
        notes: [],
        points: [...points, pointOf('Root 1', toComplex(root), 'result'), pointOf('Root 2', toComplex(negative), 'result')],
      };
    }
  }

  const roots = cNthRoots(point, n);
  const radius = Math.pow(cAbs(point), 1 / n);
  const theta = gIsZero(z) ? 0 : cArg(point);
  return {
    title: `${n}th roots of z`,
    lines: roots.map((root, k) => approxLine(`Root ${k}`, root)),
    steps: [
      gIsZero(z)
        ? 'z = 0 has only one nth root, which is 0'
        : `Polar form: z = r e^(iθ) with r = ${formatReal(cAbs(point))} and θ = ${formatAngle(theta, standard)} rad`,
      `Every root has modulus r^(1/${n}) = ${formatReal(radius)}`,
      `Root k has argument (θ + 2πk) / ${n} for k = 0, 1, …, ${n - 1}`,
    ],
    notes: [
      `There are ${n} distinct ${n}th roots, equally spaced on a circle of radius ${formatReal(radius)}.`,
      'Root 0 is the principal root, exp(Log z / n). The roots are approximations.',
    ],
    points: [...points, ...roots.map((root, k) => pointOf(`Root ${k}`, root, 'result'))],
  };
}

export function runDeMoivre(z: GaussianRational, n: number): ComplexResult {
  if (gIsZero(z)) return runPower(z, gaussian(rat(BigInt(n))));
  const point = toComplex(z);
  const radius = cAbs(point);
  const theta = cArg(point);
  const standard = gHasStandardArgument(z);
  const multiple = n * theta;
  const reduced = multiple - 2 * Math.PI * Math.round(multiple / (2 * Math.PI));
  const predicted = complex(Math.pow(radius, n) * Math.cos(multiple), Math.pow(radius, n) * Math.sin(multiple));
  const lines: ResultLine[] = [{ label: 'De Moivre result', value: `≈ ${formatReal(predicted.re)} + ${formatReal(predicted.im)}i`, tone: 'approx' }];
  const notes = ['De Moivre’s theorem holds for every integer n, including negative values. Angles are in radians.'];

  const exact = gPowInt(z, n);
  lines.push(...exactLines('Exact power z^n', exact));
  const exactValue = toComplex(exact);
  const difference = Math.hypot(predicted.re - exactValue.re, predicted.im - exactValue.im);
  if (difference < 1e-9) {
    notes.push('The De Moivre value agrees with the exact power to within rounding.');
  } else {
    notes.push('The De Moivre value and the exact power differ, so check the inputs.');
  }

  return {
    title: `De Moivre: z^${n}`,
    lines,
    steps: [
      `Polar form: z = r(cos θ + i sin θ) with r = ${formatReal(radius)} and θ = ${formatAngle(theta, standard)} rad`,
      "De Moivre's theorem: z^n = r^n (cos nθ + i sin nθ)",
      `Here nθ = ${n} × θ = ${formatReal(multiple)} rad, equivalent to ${formatReal(reduced)} rad modulo 2π`,
      `Modulus: r^n = ${formatReal(Math.pow(radius, n))}`,
    ],
    notes,
    points: [pointOf('z', point, 'input'), pointOf(`z^${n}`, predicted, 'result')],
  };
}

