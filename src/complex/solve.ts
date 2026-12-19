import { gAdd, gDiv, gEquals, gEvaluatePolynomial, gIsZero, gMul, gNeg, gSqrt, gSub, gaussian, rat, type GaussianRational } from './exact';
import { formatExactComplex } from './format';
import { exactLines, approxLine, pointOf, type ComplexResult } from './result';
import { isApproximateRoot, polynomialRoots, toComplex, type Complex } from './numeric';

function polynomialText(coefficients: readonly GaussianRational[]): string {
  const degree = coefficients.length - 1;
  const terms = coefficients
    .map((coefficient, index) => {
      if (gIsZero(coefficient)) return null;
      const power = degree - index;
      const coefficientText = `(${formatExactComplex(coefficient)})`;
      if (power === 0) return coefficientText;
      const variable = power === 1 ? 'z' : `z^${power}`;
      return `${coefficientText} ${variable}`;
    })
    .filter((term): term is string => term !== null);
  return terms.length === 0 ? '0' : terms.join(' + ');
}

function exactRootLines(roots: GaussianRational[]): ComplexResult['lines'] {
  return roots.flatMap((root, index) => exactLines(`Root ${index + 1}`, root));
}

function solveQuadraticExactly(a: GaussianRational, b: GaussianRational, c: GaussianRational): ComplexResult | null {
  const discriminant = gSub(gMul(b, b), gMul(gaussian(rat(4n)), gMul(a, c)));
  const root = gSqrt(discriminant);
  const steps = [
    `Discriminant Δ = b² − 4ac = ${formatExactComplex(discriminant)}`,
  ];
  if (root === null) return null;

  const twoA = gMul(gaussian(rat(2n)), a);
  const first = gDiv(gAdd(gNeg(b), root), twoA);
  const second = gDiv(gSub(gNeg(b), root), twoA);
  steps.push(
    `The exact square root of Δ is ${formatExactComplex(root)}`,
    'Quadratic formula: z = (−b ± √Δ) / 2a'
  );
  const notes = ['Each root was checked exactly by substituting it back into the equation.'];
  const roots = gEquals(first, second) ? [first] : [first, second];
  if (roots.length === 1) notes.push('The discriminant is zero, so there is one repeated root.');
  const exactCheck = roots.every((candidate) => gIsZero(gEvaluatePolynomial([a, b, c], candidate)));
  if (!exactCheck) notes.push('The exact substitution check did not return zero; please report this.');

  return {
    title: 'Solutions of az² + bz + c = 0',
    lines: exactRootLines(roots),
    steps,
    notes,
    points: roots.map((candidate, index) => pointOf(`Root ${index + 1}`, toComplex(candidate), 'result')),
  };
}

function solveNumerically(coefficients: readonly GaussianRational[], steps: string[]): ComplexResult {
  const floats: Complex[] = coefficients.map(toComplex);
  const roots = polynomialRoots(floats);
  const verified = roots.every((root) => isApproximateRoot(floats, root));
  return {
    title: 'Numerical solutions',
    lines: roots.map((root, index) => approxLine(`Root ${index + 1}`, root)),
    steps: [...steps, 'No exact method was used for this equation, so the roots are found numerically.'],
    notes: [
      'Numerical roots are approximations. Each one is checked by substitution.',
      verified
        ? 'Every root passes the substitution check.'
        : 'Some roots did not pass the substitution check. Repeated roots are hard to pin down numerically.',
    ],
    points: roots.map((root, index) => pointOf(`Root ${index + 1}`, root, 'result')),
  };
}

export function runSolve(input: readonly GaussianRational[]): ComplexResult {
  let coefficients = [...input];
  while (coefficients.length > 1 && gIsZero(coefficients[0] as GaussianRational)) {
    coefficients = coefficients.slice(1);
  }
  const steps = [`Write the equation: ${polynomialText(coefficients)} = 0`];
  const degree = coefficients.length - 1;

  if (degree === 0) {
    const holds = gIsZero(coefficients[0] as GaussianRational);
    steps.push(holds ? 'Every term is zero, so the equation holds for every z.' : 'A nonzero constant can never equal zero.');
    return {
      title: 'Solutions',
      lines: [{ label: 'Result', value: holds ? 'Every complex number is a solution' : 'No solution', tone: 'exact' }],
      steps,
      notes: [],
      points: [],
    };
  }

  if (degree === 1) {
    const [a, b] = coefficients as [GaussianRational, GaussianRational];
    const root = gDiv(gNeg(b), a);
    steps.push('Subtract b from both sides, then divide by a', `z = −b / a = ${formatExactComplex(root)}`);
    return {
      title: 'Solution of az + b = 0',
      lines: exactLines('Root', root),
      steps,
      notes: [`Coefficients: a = ${formatExactComplex(a)}, b = ${formatExactComplex(b)}`],
      points: [pointOf('z', toComplex(root), 'result')],
    };
  }

  if (degree === 2) {
    const [a, b, c] = coefficients as [GaussianRational, GaussianRational, GaussianRational];
    const exact = solveQuadraticExactly(a, b, c);
    if (exact) return { ...exact, steps: [...steps, ...exact.steps] };
    steps.push('The discriminant has no exact square root among Gaussian rationals');
    return solveNumerically(coefficients, steps);
  }

  steps.push(`The equation has degree ${degree}`);
  return solveNumerically(coefficients, steps);
}

