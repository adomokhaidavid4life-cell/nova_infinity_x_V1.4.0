import type { ResultLine } from '@/algebra';
import {
  gaussian,
  gHasStandardArgument,
  gIsZero,
  gNormSquared,
  gConj,
  rat,
  rSqrt,
  type GaussianRational,
} from './exact';
import { formatAngle, formatComplexApprox, formatDegrees, formatExactComplex, formatRational, formatReal } from './format';
import { type AngleInput } from './parse';
import { approxLine, pointOf, type ComplexResult } from './result';
import { complex, COMPLEX_FUNCTIONS, cAbs, cArg, cLog, toComplex, type TrigFunction } from './numeric';

const NEAR_INTEGER = 1e-12;

function nearInteger(value: number): boolean {
  return Math.abs(value - Math.round(value)) < NEAR_INTEGER;
}

export function runProperties(z: GaussianRational): ComplexResult {
  const point = toComplex(z);
  const conjugate = gConj(z);
  const normSquared = gNormSquared(z);
  const exactModulus = rSqrt(normSquared);
  const points = [pointOf('z', point, 'input'), pointOf('z̄', toComplex(conjugate), 'extra')];
  const lines: ResultLine[] = [
    { label: 'Rectangular form', value: `z = ${formatExactComplex(z)}`, tone: 'exact' },
    { label: 'Real part Re z', value: formatRational(z.re), tone: 'exact' },
    { label: 'Imaginary part Im z', value: formatRational(z.im), tone: 'exact' },
    { label: 'Conjugate z̄', value: formatExactComplex(conjugate), tone: 'exact' },
    { label: 'Squared modulus |z|²', value: formatRational(normSquared), tone: 'exact' },
    exactModulus
      ? { label: 'Modulus |z|', value: formatRational(exactModulus), tone: 'exact' }
      : { label: 'Modulus |z|', value: `≈ ${formatReal(cAbs(point))}`, tone: 'approx' },
  ];
  const steps = [
    `Conjugate: flip the sign of the imaginary part, so z̄ = ${formatExactComplex(conjugate)}`,
    `Squared modulus: |z|² = a² + b² = ${formatRational(normSquared)}`,
  ];

  if (gIsZero(z)) {
    lines.push({ label: 'Argument arg z', value: 'Undefined for z = 0', tone: 'info' });
    return {
      title: 'Form and parts of z',
      lines,
      steps,
      notes: ['z = 0 has modulus 0 and no argument, because no direction from the origin is defined.'],
      points,
    };
  }

  const theta = cArg(point);
  const standard = gHasStandardArgument(z);
  const exact = standard && exactModulus !== null;
  const thetaText = formatAngle(theta, standard);
  const modulusText = exactModulus ? formatRational(exactModulus) : formatReal(cAbs(point));
  lines.push(
    {
      label: 'Argument arg z',
      value: `${thetaText} rad (${formatDegrees(theta)})`,
      tone: standard ? 'exact' : 'approx',
    },
    {
      label: 'Polar form',
      value: `${modulusText}(cos ${thetaText} + i sin ${thetaText})`,
      tone: exact ? 'exact' : 'approx',
    },
    {
      label: 'Euler form',
      value: `${modulusText} e^(i${thetaText})`,
      tone: exact ? 'exact' : 'approx',
    }
  );
  steps.push(
    `Argument: θ = atan2(b, a) = ${thetaText} rad, measured from the positive real axis, so −π < θ ≤ π`,
    'Polar form uses z = r(cos θ + i sin θ) with r = |z|; Euler form writes the same as r·e^(iθ)'
  );
  return {
    title: 'Form and parts of z',
    lines,
    steps,
    notes: ['Angles are in radians. The argument is the principal value in (−π, π].'],
    points,
  };
}

export function runEuler(angle: AngleInput): ComplexResult {
  const theta = angle.radians;
  const cosine = Math.cos(theta);
  const sine = Math.sin(theta);
  const angleText = formatAngle(theta, angle.symbolic);
  const value = complex(cosine, sine);
  const exactRectangular = nearInteger(cosine) && nearInteger(sine);
  const rectangular = exactRectangular
    ? {
        label: 'Rectangular form',
        value: formatExactComplex(
          gaussian(rat(BigInt(Math.round(cosine))), rat(BigInt(Math.round(sine))))
        ),
        tone: 'exact' as const,
      }
    : { label: 'Rectangular form', value: `≈ ${formatComplexApprox(value)}`, tone: 'approx' as const };
  const notes = ['θ is measured in radians. The symbol π is 3.14159…'];
  if (Math.abs(theta - Math.PI) < NEAR_INTEGER) notes.push("Euler's identity: e^(iπ) + 1 = 0.");

  return {
    title: 'Euler form e^(iθ)',
    lines: [
      { label: 'Euler form', value: `e^(i${angleText})`, tone: 'exact' },
      rectangular,
      { label: 'Modulus', value: '1', tone: 'exact' },
      { label: 'Argument', value: `${angleText} rad`, tone: angle.symbolic ? 'exact' : 'approx' },
    ],
    steps: [
      "Euler's formula: e^(iθ) = cos θ + i sin θ",
      `θ = ${angleText} rad`,
      `cos θ = ${formatReal(cosine)} and sin θ = ${formatReal(sine)}`,
      'Since |cos θ + i sin θ|² = cos²θ + sin²θ = 1, the modulus is always 1',
    ],
    notes,
    points: [pointOf('e^(iθ)', value, 'result')],
  };
}

export function runLog(z: GaussianRational): ComplexResult {
  const point = toComplex(z);
  const principal = cLog(point);
  const theta = cArg(point);
  const real = principal.re;
  const standard = gHasStandardArgument(z);
  const lines: ResultLine[] = [
    approxLine('Principal value Log z', principal),
    { label: 'Real part ln|z|', value: `≈ ${formatReal(real)}`, tone: 'approx' },
    { label: 'Imaginary part Arg z', value: `${formatAngle(theta, standard)} rad`, tone: standard ? 'exact' : 'approx' },
  ];
  for (const k of [-1, 0, 1]) {
    lines.push({
      label: `Branch k = ${k}`,
      value: `≈ ${formatComplexApprox(complex(real, theta + 2 * Math.PI * k))}`,
      tone: 'approx',
    });
  }
  return {
    title: 'Principal logarithm Log z',
    lines,
    steps: [
      'Polar form: z = |z| e^(i·Arg z), so ln z = ln|z| + i·Arg z',
      `|z| = ${formatReal(cAbs(point))}, so ln|z| = ${formatReal(real)}`,
      `Arg z = ${formatAngle(theta, standard)} rad, the principal argument in (−π, π]`,
      'The branch k adds 2πik to the principal value',
    ],
    notes: [
      'Log z has infinitely many values, Log z + 2πik for every integer k. The principal value uses k = 0.',
      'The principal logarithm has a branch cut along the negative real axis, where Arg jumps from π to −π.',
    ],
    points: [pointOf('z', point, 'input')],
  };
}

const FORMULAS: Record<TrigFunction, string> = {
  exp: 'e^(a+bi) = e^a (cos b + i sin b)',
  sin: 'sin(a+bi) = sin a · cosh b + i · cos a · sinh b',
  cos: 'cos(a+bi) = cos a · cosh b − i · sin a · sinh b',
  tan: 'tan z = sin z / cos z',
  sinh: 'sinh(a+bi) = sinh a · cos b + i · cosh a · sin b',
  cosh: 'cosh(a+bi) = cosh a · cos b + i · sinh a · sin b',
  tanh: 'tanh z = sinh z / cosh z',
};

const VALUE_AT_ZERO: Record<TrigFunction, number> = {
  exp: 1,
  sin: 0,
  cos: 1,
  tan: 0,
  sinh: 0,
  cosh: 1,
  tanh: 0,
};

export function runFunction(fn: TrigFunction, z: GaussianRational): ComplexResult {
  const point = toComplex(z);
  const points = [pointOf('z', point, 'input')];
  if (gIsZero(z)) {
    return {
      title: `${fn}(z) at z = 0`,
      lines: [{ label: `${fn}(0)`, value: String(VALUE_AT_ZERO[fn]), tone: 'exact' }],
      steps: [`Formula: ${FORMULAS[fn]}`, `At z = 0 the value is exactly ${VALUE_AT_ZERO[fn]}`],
      notes: ['Angles are in radians.'],
      points,
    };
  }
  const value = COMPLEX_FUNCTIONS[fn](point);
  const notes = ['Angles are in radians.'];
  if (fn === 'tan' || fn === 'tanh') {
    notes.push('tan and tanh are undefined wherever cos z or cosh z is zero. Results get very large near those points.');
  }
  return {
    title: `${fn}(z)`,
    lines: [approxLine(`${fn}(z)`, value)],
    steps: [
      `Formula: ${FORMULAS[fn]}`,
      `With a = ${formatReal(point.re)} and b = ${formatReal(point.im)}, evaluate the real functions in the formula`,
    ],
    notes,
    points: [...points, pointOf(`${fn}(z)`, value, 'result')],
  };
}

