import { MathError } from '@/math/errors';
import { gaussian, rat, rToNumber, type GaussianRational } from './exact';
import { type Rational } from '@/math/rational';

const UNSIGNED = '\\d+(?:\\.\\d+)?(?:\\/\\d+)?';
const REAL = /^([+-]?)(\d+)(?:\.(\d+))?(?:\/(\d+))?$/;
const PURE_REAL = new RegExp(`^[+-]?(?:${UNSIGNED})$`);
const PURE_IMAG = new RegExp(`^([+-]?)(${UNSIGNED})?\\*?i$`);
const FULL = new RegExp(`^([+-]?${UNSIGNED})([+-])(${UNSIGNED})?\\*?i$`);
const PI_FORM = new RegExp(`^([+-]?)(${UNSIGNED})?\\*?pi(?:\\/(\\d+))?$`);

export function parseRealNumber(text: string, name: string): Rational {
  const match = REAL.exec(text);
  if (!match) throw new MathError(`${name} must be a real number such as 3, -2.5 or 3/4`, 'syntax');
  const sign = match[1] === '-' ? -1n : 1n;
  const whole = match[2] ?? '0';
  const fraction = match[3] ?? '';
  const denominator = match[4] === undefined ? 1n : BigInt(match[4]);
  if (denominator === 0n) throw new MathError(`${name} has a denominator of 0`, 'domain');
  const numerator = sign * BigInt(whole + fraction);
  const scale = 10n ** BigInt(fraction.length);
  return rat(numerator, denominator * scale);
}

export function parseComplex(text: string, name = 'z'): GaussianRational {
  const compact = text.replace(/\s+/g, '').replace(/^[a-zA-Z]=/, '');
  if (PURE_REAL.test(compact)) return gaussian(parseRealNumber(compact, name));
  const imaginary = PURE_IMAG.exec(compact);
  if (imaginary) {
    return gaussian(rat(0n), parseRealNumber((imaginary[1] ?? '') + (imaginary[2] ?? '1'), name));
  }
  const full = FULL.exec(compact);
  if (full) {
    return gaussian(
      parseRealNumber(full[1] ?? '0', name),
      parseRealNumber((full[2] ?? '+') + (full[3] ?? '1'), name)
    );
  }
  throw new MathError(`${name} must be a complex number such as 3 + 4i, -2i or 5`, 'syntax');
}

export function parseInteger(text: string, name: string, min: number, max: number): number {
  const value = parseRealNumber(text.trim(), name);
  if (value.denominator !== 1n) throw new MathError(`${name} must be a whole number`, 'syntax');
  const whole = Number(value.numerator);
  if (whole < min || whole > max) throw new MathError(`${name} must be between ${min} and ${max}`, 'domain');
  return whole;
}

export interface AngleInput {
  readonly radians: number;
  readonly symbolic: boolean;
}

export function parseAngle(text: string): AngleInput {
  const compact = text.replace(/\s+/g, '').replace(/π/g, 'pi').toLowerCase();
  const piForm = PI_FORM.exec(compact);
  if (piForm) {
    const sign = piForm[1] === '-' ? -1 : 1;
    const coefficient = piForm[2] ? rToNumber(parseRealNumber(piForm[2], 'Angle')) : 1;
    const denominator = piForm[3] ? Number(piForm[3]) : 1;
    if (denominator === 0) throw new MathError('Angle has a denominator of 0', 'domain');
    return { radians: (sign * coefficient * Math.PI) / denominator, symbolic: true };
  }
  return { radians: rToNumber(parseRealNumber(compact, 'Angle')), symbolic: false };
}
