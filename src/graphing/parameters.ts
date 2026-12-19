import { FUNCTION_NAMES } from '@/calculus/expr';

/** Letters that act as adjustable parameters. x is the variable and e is Euler's number, so neither is listed. */
export const PARAMETER_LETTERS = 'abcdhkmnpqrst';
export const MAX_PARAMETERS = 4;

const WORDS = [...FUNCTION_NAMES, 'sqrt', 'log', 'pi'].sort((a, b) => b.length - a.length);

export interface ParameterSettings {
  readonly name: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly playing: boolean;
}

export const DEFAULT_RANGE = { min: -5, max: 5 } as const;

/** Splits the letters of `source` into function names and single letters, longest function name first. */
function* pieces(source: string): Generator<{ text: string; start: number; isWord: boolean }> {
  const lower = source.toLowerCase();
  let pos = 0;
  while (pos < lower.length) {
    if (/[a-z]/.test(lower[pos])) {
      const word = WORDS.find((candidate) => lower.startsWith(candidate, pos));
      if (word) {
        yield { text: word, start: pos, isWord: true };
        pos += word.length;
      } else {
        yield { text: lower[pos], start: pos, isWord: false };
        pos += 1;
      }
    } else {
      pos += 1;
    }
  }
}

/** The distinct parameter letters used in a formula, in the order they first appear. */
export function findParameters(source: string): string[] {
  const found: string[] = [];
  for (const piece of pieces(source)) {
    if (!piece.isWord && PARAMETER_LETTERS.includes(piece.text) && !found.includes(piece.text)) found.push(piece.text);
  }
  return found;
}

/** Writes a number in plain decimal form. The Calculus parser reads 1e-7 as 1·e − 7, so exponents must never appear. */
export function plainDecimal(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Math.abs(value) < 1e-10) return '0';
  return value.toFixed(10).replace(/\.?0+$/, '');
}

/** Replaces each parameter letter by its value in brackets, so that a = -2 in "a*x" gives "(-2)*x". */
export function substituteParameters(source: string, values: Readonly<Record<string, number>>): string {
  let out = '';
  let cursor = 0;
  for (const piece of pieces(source)) {
    if (piece.isWord || !(piece.text in values)) continue;
    out += source.slice(cursor, piece.start) + `(${plainDecimal(values[piece.text])})`;
    cursor = piece.start + 1;
  }
  return out + source.slice(cursor);
}

export function valuesOf(parameters: readonly ParameterSettings[]): Record<string, number> {
  return Object.fromEntries(parameters.map((parameter) => [parameter.name, parameter.value]));
}

/** The settings for a newly found parameter: value 1 on a −5 … 5 slider. */
export function newParameter(name: string): ParameterSettings {
  return { name, value: 1, min: DEFAULT_RANGE.min, max: DEFAULT_RANGE.max, playing: false };
}

/** A new value for a slider. A value outside the range widens the range to include it, as typing one in should. */
export function withValue(parameter: ParameterSettings, value: number): ParameterSettings {
  if (!Number.isFinite(value)) return parameter;
  const bound = 1e6;
  const clamped = Math.max(-bound, Math.min(bound, value));
  return { ...parameter, value: clamped, min: Math.min(parameter.min, clamped), max: Math.max(parameter.max, clamped) };
}

/** A new slider range. The value is kept inside it, and an empty or reversed range is refused. */
export function withRange(parameter: ParameterSettings, min: number, max: number): ParameterSettings {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(min < max)) return parameter;
  return { ...parameter, min, max, value: Math.max(min, Math.min(max, parameter.value)) };
}

/** Seconds for the value to sweep from one end of the slider to the other. */
export const SWEEP_SECONDS = 5;

/** Moves an animated parameter along its slider, bouncing between the ends. */
export function advance(parameter: ParameterSettings, direction: 1 | -1, seconds: number): { parameter: ParameterSettings; direction: 1 | -1 } {
  const distance = ((parameter.max - parameter.min) / SWEEP_SECONDS) * seconds * direction;
  let value = parameter.value + distance;
  let next = direction;
  if (value >= parameter.max) {
    value = parameter.max;
    next = -1;
  } else if (value <= parameter.min) {
    value = parameter.min;
    next = 1;
  }
  return { parameter: { ...parameter, value }, direction: next };
}

/** Text such as "a = 2, b = 0.5" for describing the current values. */
export function describeValues(parameters: readonly ParameterSettings[]): string {
  return parameters.map((parameter) => `${parameter.name} = ${Number(parameter.value.toFixed(3))}`).join(', ');
}
