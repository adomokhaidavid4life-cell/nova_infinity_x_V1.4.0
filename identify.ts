export interface Identification {
  /** Human-readable closed form, such as π²/6. */
  readonly text: string;
  readonly value: number;
}

interface Constant {
  readonly label: string;
  readonly value: number;
  /** Put a space between a numerator and the label, as in 3 ln 2. */
  readonly spaced?: boolean;
}

const CONSTANTS: readonly Constant[] = [
  { label: 'π', value: Math.PI },
  { label: 'π²', value: Math.PI ** 2 },
  { label: 'π³', value: Math.PI ** 3 },
  { label: 'π⁴', value: Math.PI ** 4 },
  { label: 'ln 2', value: Math.LN2, spaced: true },
  { label: 'ln 3', value: Math.log(3), spaced: true },
  { label: 'e', value: Math.E },
  { label: '1/e', value: 1 / Math.E },
  { label: '√2', value: Math.SQRT2 },
  { label: '√3', value: Math.sqrt(3) },
  { label: '√5', value: Math.sqrt(5) },
  { label: 'φ', value: (1 + Math.sqrt(5)) / 2 },
  { label: 'ζ(3)', value: 1.2020569031595942 },
  { label: 'G', value: 0.915965594177219 },
];

const MAX_RATIONAL_DENOMINATOR = 2000;
const MAX_MULTIPLIER_DENOMINATOR = 360;
const MAX_INTEGER_SHIFT = 4;

/** Best rational approximation p/q to x with q ≤ maxDenominator, from continued fraction convergents. */
export function bestRational(x: number, maxDenominator: number): { p: number; q: number } {
  const sign = x < 0 ? -1 : 1;
  let y = Math.abs(x);
  let hPrev = 1;
  let hPrev2 = 0;
  let kPrev = 0;
  let kPrev2 = 1;
  for (let i = 0; i < 40; i += 1) {
    const a = Math.floor(y);
    const h = a * hPrev + hPrev2;
    const k = a * kPrev + kPrev2;
    if (k > maxDenominator) break;
    hPrev2 = hPrev;
    hPrev = h;
    kPrev2 = kPrev;
    kPrev = k;
    const fraction = y - a;
    if (fraction < 1e-15) break;
    y = 1 / fraction;
  }
  return { p: sign * hPrev, q: kPrev };
}

function fractionText(p: number, q: number): string {
  const numerator = `${p < 0 ? '−' : ''}${Math.abs(p)}`;
  return q === 1 ? numerator : `${numerator}/${q}`;
}

function multipleText(p: number, q: number, constant: Constant): string {
  const magnitude = Math.abs(p);
  const prefix = magnitude === 1 ? '' : `${magnitude}${constant.spaced ? ' ' : ''}`;
  return `${prefix}${constant.label}${q === 1 ? '' : `/${q}`}`;
}

/**
 * Looks for a simple closed form for a number known to about `error`: a fraction p/q, or a small rational
 * multiple of π, π², π³, π⁴, ln 2, ln 3, e, 1/e, √2, √3, √5, φ, ζ(3) or Catalan's G, plus a small integer.
 * A match is numerical evidence that the closed form is right, not a proof. Returns null when the number is not known
 * well enough for a match to mean anything, or when nothing simple fits.
 */
export function identify(value: number, error: number): Identification | null {
  if (!Number.isFinite(value) || !Number.isFinite(error)) return null;
  const scale = Math.max(1, Math.abs(value));
  if (error > 1e-9 * scale) return null;
  const tolerance = Math.max(10 * error, 1e-12 * scale);

  let best: { score: number; text: string } | null = null;
  const consider = (score: number, text: string) => {
    if (best === null || score < best.score) best = { score, text };
  };

  const rational = bestRational(value, MAX_RATIONAL_DENOMINATOR);
  if (Math.abs(value - rational.p / rational.q) <= tolerance) consider(Math.abs(rational.p) + rational.q, fractionText(rational.p, rational.q));

  for (const constant of CONSTANTS) {
    for (let shift = -MAX_INTEGER_SHIFT; shift <= MAX_INTEGER_SHIFT; shift += 1) {
      const multiplier = (value - shift) / constant.value;
      if (Math.abs(multiplier) < 1e-9) continue;
      const { p, q } = bestRational(multiplier, MAX_MULTIPLIER_DENOMINATOR);
      if (p === 0 || Math.abs(value - (shift + (p / q) * constant.value)) > tolerance) continue;
      const term = multipleText(p, q, constant);
      let text: string;
      if (shift === 0) text = p < 0 ? `−${term}` : term;
      else if (p < 0) text = `${shift} − ${term}`;
      else text = `${term} ${shift < 0 ? '−' : '+'} ${Math.abs(shift)}`;
      consider(200 + Math.abs(p) + q + 6 * Math.abs(shift), text);
    }
  }
  return best === null ? null : { text: (best as { text: string }).text, value };
}
