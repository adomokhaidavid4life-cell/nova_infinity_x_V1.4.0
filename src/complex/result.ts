import type { ResultLine } from '@/algebra';
import { formatComplexApprox, formatExactComplex } from './format';
import { gIsZero, type GaussianRational } from './exact';
import { toComplex, type Complex } from './numeric';

export interface PlanePoint {
  readonly label: string;
  readonly re: number;
  readonly im: number;
  readonly role: 'input' | 'result' | 'extra';
}

export interface ComplexResult {
  readonly title: string;
  readonly lines: readonly ResultLine[];
  readonly steps: readonly string[];
  readonly notes: readonly string[];
  readonly points: readonly PlanePoint[];
}

export function exactLines(label: string, value: GaussianRational): ResultLine[] {
  const lines: ResultLine[] = [{ label, value: formatExactComplex(value), tone: 'exact' }];
  const isGaussianInteger = value.re.denominator === 1n && value.im.denominator === 1n;
  if (!isGaussianInteger && !gIsZero(value)) {
    lines.push({ label: `${label} (decimal)`, value: `≈ ${formatComplexApprox(toComplex(value))}`, tone: 'approx' });
  }
  return lines;
}

export function approxLine(label: string, value: Complex): ResultLine {
  return { label, value: `≈ ${formatComplexApprox(value)}`, tone: 'approx' };
}

export function pointOf(label: string, value: Complex, role: PlanePoint['role']): PlanePoint {
  return { label, re: value.re, im: value.im, role };
}
