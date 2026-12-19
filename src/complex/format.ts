import { type Rational } from '@/math/rational';
import { rIsZero, type GaussianRational } from './exact';
import { type Complex } from './numeric';

const MAX_PI_DENOMINATOR = 12;

export function formatRational(value: Rational): string {
  return value.denominator === 1n ? value.numerator.toString() : `${value.numerator}/${value.denominator}`;
}

export function formatExactComplex(value: GaussianRational): string {
  if (rIsZero(value.im)) return formatRational(value.re);
  const negativeImag = value.im.numerator < 0n;
  const magnitude: Rational = negativeImag
    ? { numerator: -value.im.numerator, denominator: value.im.denominator }
    : value.im;
  const imagText = magnitude.numerator === magnitude.denominator ? 'i' : `${formatRational(magnitude)}i`;
  if (rIsZero(value.re)) return `${negativeImag ? '-' : ''}${imagText}`;
  return `${formatRational(value.re)} ${negativeImag ? '-' : '+'} ${imagText}`;
}

export function formatReal(x: number): string {
  if (Math.abs(x) < 1e-10) return '0';
  return String(Number(x.toPrecision(10)));
}

export function formatComplexApprox(z: Complex): string {
  const real = formatReal(z.re);
  const imagMagnitude = formatReal(Math.abs(z.im));
  if (imagMagnitude === '0') return real;
  const negativeImag = z.im < 0;
  const imagText = imagMagnitude === '1' ? 'i' : `${imagMagnitude}i`;
  if (real === '0') return `${negativeImag ? '-' : ''}${imagText}`;
  return `${real} ${negativeImag ? '-' : '+'} ${imagText}`;
}

export function formatAngleSymbol(theta: number): string | null {
  const fraction = theta / Math.PI;
  for (let denominator = 1; denominator <= MAX_PI_DENOMINATOR; denominator++) {
    const numerator = Math.round(fraction * denominator);
    if (Math.abs(fraction * denominator - numerator) > 1e-9) continue;
    if (numerator === 0) return '0';
    const magnitude = Math.abs(numerator) === 1 ? 'π' : `${Math.abs(numerator)}π`;
    const body = denominator === 1 ? magnitude : `${magnitude}/${denominator}`;
    return numerator < 0 ? `-${body}` : body;
  }
  return null;
}

export function formatAngle(theta: number, exact: boolean): string {
  const symbol = exact ? formatAngleSymbol(theta) : null;
  return symbol ?? formatReal(theta);
}

export function formatDegrees(theta: number): string {
  return `${formatReal((theta * 180) / Math.PI)}°`;
}
