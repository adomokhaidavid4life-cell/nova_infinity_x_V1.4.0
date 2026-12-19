import type { Rational } from './rational';

export interface Fraction {
  numerator: number;
  denominator: number;
}

export function formatRational(value: Rational): string {
  return value.denominator === 1n ? value.numerator.toString() : `${value.numerator}/${value.denominator}`;
}

const MAX_FRACTION_DENOMINATOR = 1_000_000;

export function formatNumber(value: number): string {
  if (value === 0) return '0';
  const magnitude = Math.abs(value);
  if (magnitude >= 1e12 || magnitude < 1e-6) {
    const [mantissa, exponent] = value.toExponential(9).split('e');
    return `${Number(mantissa)} × 10^${Number(exponent)}`;
  }
  return String(Number(value.toPrecision(12)));
}

export function toFraction(value: number, tolerance = 1e-12): Fraction | null {
  if (!Number.isFinite(value)) return null;
  const scale = Math.max(1, Math.abs(value));
  if (Math.abs(value - Math.round(value)) <= tolerance * scale) return null;

  let previousNumerator = 0;
  let numerator = 1;
  let previousDenominator = 1;
  let denominator = 0;
  let remainder = value;

  for (let i = 0; i < 64; i++) {
    const whole = Math.floor(remainder);
    const nextNumerator = whole * numerator + previousNumerator;
    const nextDenominator = whole * denominator + previousDenominator;
    if (nextDenominator > MAX_FRACTION_DENOMINATOR) break;

    if (Math.abs(value - nextNumerator / nextDenominator) <= tolerance * scale) {
      return { numerator: nextNumerator, denominator: nextDenominator };
    }

    previousNumerator = numerator;
    numerator = nextNumerator;
    previousDenominator = denominator;
    denominator = nextDenominator;

    const fractional = remainder - whole;
    if (fractional === 0) break;
    remainder = 1 / fractional;
  }

  return null;
}
