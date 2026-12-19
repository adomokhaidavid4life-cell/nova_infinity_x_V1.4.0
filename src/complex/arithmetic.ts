import { MathError } from '@/math/errors';
import { formatExactComplex, formatRational } from './format';
import { gAdd, gConj, gDiv, gIsZero, gMul, gNormSquared, gSub, rMul, type GaussianRational } from './exact';
import { exactLines, pointOf, type ComplexResult } from './result';
import { toComplex } from './numeric';

export type BinaryOperation = 'add' | 'subtract' | 'multiply' | 'divide';

export function runArithmetic(operation: BinaryOperation, z: GaussianRational, w: GaussianRational): ComplexResult {
  const points = [pointOf('z', toComplex(z), 'input'), pointOf('w', toComplex(w), 'input')];
  const writeZ = `z = ${formatExactComplex(z)}`;
  const writeW = `w = ${formatExactComplex(w)}`;

  if (operation === 'add' || operation === 'subtract') {
    const sign = operation === 'add' ? '+' : '-';
    const result = operation === 'add' ? gAdd(z, w) : gSub(z, w);
    const title = operation === 'add' ? 'Sum z + w' : 'Difference z − w';
    return {
      title,
      lines: exactLines(operation === 'add' ? 'z + w' : 'z − w', result),
      steps: [
        `Write ${writeZ} and ${writeW}`,
        `Real parts: ${formatRational(z.re)} ${sign} ${formatRational(w.re)} = ${formatRational(result.re)}`,
        `Imaginary parts: ${formatRational(z.im)} ${sign} ${formatRational(w.im)} = ${formatRational(result.im)}`,
      ],
      notes: [],
      points: [...points, pointOf(operation === 'add' ? 'z + w' : 'z − w', toComplex(result), 'result')],
    };
  }

  if (operation === 'multiply') {
    const ac = rMul(z.re, w.re);
    const bd = rMul(z.im, w.im);
    const ad = rMul(z.re, w.im);
    const bc = rMul(z.im, w.re);
    const result = gMul(z, w);
    return {
      title: 'Product z × w',
      lines: exactLines('z × w', result),
      steps: [
        `Write ${writeZ} and ${writeW}`,
        `Expand: (a + bi)(c + di) = ac + adi + bci + bd·i²`,
        `Use i² = −1: the real part is ac − bd = ${formatRational(ac)} − (${formatRational(bd)}) = ${formatRational(result.re)}`,
        `The imaginary part is ad + bc = ${formatRational(ad)} + ${formatRational(bc)} = ${formatRational(result.im)}`,
      ],
      notes: [],
      points: [...points, pointOf('z × w', toComplex(result), 'result')],
    };
  }

  if (gIsZero(w)) throw new MathError('Cannot divide by zero: w must not be 0', 'domain');
  const conjugate = gConj(w);
  const scale = gNormSquared(w);
  const numerator = gMul(z, conjugate);
  const result = gDiv(z, w);
  return {
    title: 'Quotient z ÷ w',
    lines: exactLines('z ÷ w', result),
    steps: [
      `Write ${writeZ} and ${writeW}`,
      `Multiply the top and bottom by the conjugate of w, which is ${formatExactComplex(conjugate)}`,
      `The bottom becomes |w|² = ${formatRational(scale)}, which is a real number`,
      `The top becomes (${formatExactComplex(z)})(${formatExactComplex(conjugate)}) = ${formatExactComplex(numerator)}`,
      `Divide both parts by ${formatRational(scale)} to get ${formatExactComplex(result)}`,
    ],
    notes: [`Check: the quotient multiplied by w gives back z, because ${formatExactComplex(result)} × w = z.`],
    points: [...points, pointOf('z ÷ w', toComplex(result), 'result')],
  };
}
