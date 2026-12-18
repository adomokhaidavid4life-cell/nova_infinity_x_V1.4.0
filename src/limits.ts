import { CalculusError } from './errors';
import { evalAt } from './evaluate';
import { bin, fn, neg, num, numR, PI, X, type Expr, type FnName } from './expr';
import { differentiate } from './differentiate';
import { formatApprox, formatExpr } from './format';
import { evalPoly, rationalForm, rootMultiplicity, type RationalFunction } from './rational-function';
import { isZeroR, rdiv, toNumberR } from './rationals';
import { degreeOf, dependsOnX, exactRational, simplify } from './simplify';
import { signNear, type Direction, type Side, type Target } from './bounds';

const MAX_DEPTH = 6;
const ZERO_TOLERANCE = 1e-12;
const NUMERIC_EXPONENTS = [2, 3, 4, 5, 6, 7, 8, 9];

export type Method = 'rational' | 'laws' | 'lhopital' | 'numerical';

export type Value =
  | { readonly kind: 'finite'; readonly expr: Expr | null; readonly approx: number; readonly exact: boolean }
  | { readonly kind: 'infinite'; readonly sign: 1 | -1; readonly exact: boolean }
  | { readonly kind: 'none'; readonly reason: string }
  | { readonly kind: 'indeterminate' }
  | { readonly kind: 'unknown'; readonly reason: string };

export interface SideResult {
  readonly side: Side | 0;
  readonly value: Value;
  readonly method: Method;
  readonly steps: readonly string[];
}

export type Verdict = 'exists' | 'infinite' | 'does-not-exist' | 'unresolved';

export interface LimitResult {
  readonly verdict: Verdict;
  readonly value: Value | null;
  readonly sides: readonly SideResult[];
  readonly steps: readonly string[];
  readonly summary: string;
}

const UNKNOWN = (reason: string): Value => ({ kind: 'unknown', reason });
const NONE = (reason: string): Value => ({ kind: 'none', reason });
const INFINITE = (sign: 1 | -1, exact = true): Value => ({ kind: 'infinite', sign, exact });
const INDETERMINATE: Value = { kind: 'indeterminate' };

function finiteValue(expr: Expr, exact = true): Value {
  const approx = evalAt(expr, 0);
  return Number.isFinite(approx) ? { kind: 'finite', expr, approx, exact } : UNKNOWN('the value is undefined');
}

const isZeroValue = (v: Value): boolean =>
  v.kind === 'finite' && (Math.abs(v.approx) < ZERO_TOLERANCE || (v.expr !== null && v.expr.kind === 'num' && isZeroR(v.expr.value)));

const signOf = (v: Value & { kind: 'finite' }): 1 | -1 => (v.approx > 0 ? 1 : -1);
const productSign = (a: 1 | -1, b: 1 | -1): 1 | -1 => (a === b ? 1 : -1);

function negateValue(v: Value): Value {
  switch (v.kind) {
    case 'finite':
      return { ...v, expr: v.expr && simplify(neg(v.expr)), approx: -v.approx };
    case 'infinite':
      return { ...v, sign: v.sign === 1 ? -1 : 1 };
    default:
      return v;
  }
}

function addValues(a: Value, b: Value): Value {
  if (a.kind === 'finite' && b.kind === 'finite') {
    const expr = a.expr && b.expr ? simplify(bin('+', a.expr, b.expr)) : null;
    return { kind: 'finite', expr, approx: a.approx + b.approx, exact: a.exact && b.exact };
  }
  if (a.kind === 'infinite' && b.kind === 'infinite') {
    return a.sign === b.sign ? INFINITE(a.sign, a.exact && b.exact) : INDETERMINATE;
  }
  if (a.kind === 'infinite' && b.kind === 'finite') return INFINITE(a.sign, a.exact && b.exact);
  if (a.kind === 'finite' && b.kind === 'infinite') return INFINITE(b.sign, a.exact && b.exact);
  if (a.kind === 'indeterminate' || b.kind === 'indeterminate') return INDETERMINATE;
  return UNKNOWN('a term has no limit');
}

function multiplyValues(a: Value, b: Value): Value {
  if (a.kind === 'finite' && b.kind === 'finite') {
    const expr = a.expr && b.expr ? simplify(bin('*', a.expr, b.expr)) : null;
    return { kind: 'finite', expr, approx: a.approx * b.approx, exact: a.exact && b.exact };
  }
  if (a.kind === 'infinite' && b.kind === 'infinite') {
    return INFINITE(a.sign === b.sign ? 1 : -1, a.exact && b.exact);
  }
  const [inf, fin] = a.kind === 'infinite' ? [a, b] : [b, a];
  if (inf.kind === 'infinite' && fin.kind === 'finite') {
    if (isZeroValue(fin)) return INDETERMINATE;
    return INFINITE(productSign(inf.sign, signOf(fin)), inf.exact && fin.exact);
  }
  if (a.kind === 'indeterminate' || b.kind === 'indeterminate') return INDETERMINATE;
  return UNKNOWN('a factor has no limit');
}

function divideValues(e: Extract<Expr, { kind: 'bin' }>, a: Value, b: Value, target: Target, side: Side): Value {
  if (b.kind === 'finite' && isZeroValue(b)) {
    if (a.kind === 'finite' && isZeroValue(a)) return INDETERMINATE;
    if (a.kind === 'finite' || a.kind === 'infinite') {
      const sign = signNear(e.right, target, side);
      if (sign === 0) return UNKNOWN('the denominator changes sign without a clear limit');
      const numeratorSign = a.kind === 'finite' ? signOf(a) : a.sign;
      return INFINITE((numeratorSign * sign) as 1 | -1, a.exact);
    }
    return a;
  }
  if (b.kind === 'infinite') {
    if (a.kind === 'finite') return { kind: 'finite', expr: num(0), approx: 0, exact: a.exact && b.exact };
    return a.kind === 'infinite' ? INDETERMINATE : a;
  }
  if (a.kind === 'finite' && b.kind === 'finite') {
    const expr = a.expr && b.expr ? simplify(bin('/', a.expr, b.expr)) : null;
    return { kind: 'finite', expr, approx: a.approx / b.approx, exact: a.exact && b.exact };
  }
  if (a.kind === 'infinite' && b.kind === 'finite') return INFINITE(productSign(a.sign, signOf(b)), a.exact && b.exact);
  if (a.kind === 'indeterminate' || b.kind === 'indeterminate') return INDETERMINATE;
  return UNKNOWN('the quotient has no limit');
}

function powerValue(base: Value, exponent: Value): Value {
  if (base.kind === 'finite' && exponent.kind === 'finite') {
    if (base.approx < 0 || (base.approx === 0 && exponent.approx <= 0)) return UNKNOWN('the power is undefined here');
    const value = Math.pow(base.approx, exponent.approx);
    if (!Number.isFinite(value)) return UNKNOWN('the power has no finite value');
    const expr = base.expr && exponent.expr ? simplify(bin('^', base.expr, exponent.expr)) : null;
    return { kind: 'finite', expr, approx: value, exact: base.exact && exponent.exact };
  }
  if (base.kind === 'infinite' && base.sign === 1 && exponent.kind === 'finite') {
    if (exponent.approx > 0) return INFINITE(1, base.exact && exponent.exact);
    if (exponent.approx < 0) return { kind: 'finite', expr: num(0), approx: 0, exact: base.exact && exponent.exact };
  }
  return UNKNOWN('this power has no limit by the laws');
}

const LIMITS_AT_INFINITY: Partial<Record<FnName, (s: 1 | -1) => Value>> = {
  ln: (s) => (s === 1 ? INFINITE(1) : NONE('ln is undefined for negative numbers')),
  exp: (s) => (s === 1 ? INFINITE(1) : { kind: 'finite', expr: num(0), approx: 0, exact: true }),
  atan: (s) => ({ kind: 'finite', expr: bin('/', s === 1 ? PI : neg(PI), num(2)), approx: (s * Math.PI) / 2, exact: true }),
  tanh: (s) => ({ kind: 'finite', expr: num(s), approx: s, exact: true }),
  sinh: (s) => INFINITE(s),
  asinh: (s) => INFINITE(s),
  cosh: () => INFINITE(1),
  abs: () => INFINITE(1),
  acosh: (s) => (s === 1 ? INFINITE(1) : NONE('acosh is undefined below 1')),
  sin: () => NONE('sin oscillates between -1 and 1'),
  cos: () => NONE('cos oscillates between -1 and 1'),
  tan: () => NONE('tan oscillates without a limit'),
  cot: () => NONE('cot oscillates without a limit'),
  sec: () => NONE('sec oscillates without a limit'),
  csc: () => NONE('csc oscillates without a limit'),
  asin: () => NONE('asin is undefined beyond ±1'),
  acos: () => NONE('acos is undefined beyond ±1'),
  atanh: () => NONE('atanh is undefined beyond ±1'),
};

function continuousAt(g: Expr, x0: number): boolean {
  const v0 = evalAt(g, x0);
  if (!Number.isFinite(v0)) return false;
  for (const h of [1e-6, 1e-8]) {
    for (const s of [-1, 1]) {
      const v = evalAt(g, x0 + s * h);
      if (!Number.isFinite(v) || Math.abs(v - v0) > 1e-3 * (1 + Math.abs(v0))) return false;
    }
  }
  return true;
}

function functionValue(name: FnName, arg: Expr, argValue: Value, target: Target, side: Side): Value {
  if (argValue.kind === 'infinite') {
    const atom = LIMITS_AT_INFINITY[name];
    return atom ? atom(argValue.sign) : UNKNOWN(`${name} has no known limit at infinity`);
  }
  if (argValue.kind !== 'finite') return argValue;
  const elementary = fn(name, X);
  const at = argValue.approx;
  if (continuousAt(elementary, at)) {
    const expr = argValue.expr ? simplify(fn(name, argValue.expr)) : null;
    return { kind: 'finite', expr, approx: evalAt(elementary, at), exact: argValue.exact };
  }
  if (name === 'ln' && at === 0 && target.kind === 'point') {
    if (arg.kind === 'fn' && arg.name === 'abs') return INFINITE(-1);
    if (arg.kind === 'var') return side === 1 ? INFINITE(-1) : NONE('ln is undefined to the left of 0');
  }
  return UNKNOWN(`${name} is not continuous at this point`);
}

function lawValue(e: Expr, target: Target, side: Side, depth: number): Value {
  if (depth > MAX_DEPTH) return UNKNOWN('the expression is too deeply nested');
  if (!dependsOnX(e)) return finiteValue(e);
  switch (e.kind) {
    case 'var':
      return target.kind === 'point' ? finiteValue(target.expr) : INFINITE(target.sign);
    case 'neg':
      return negateValue(lawValue(e.arg, target, side, depth + 1));
    case 'fn':
      return functionValue(e.name, e.arg, lawValue(e.arg, target, side, depth + 1), target, side);
    case 'bin':
      return binaryValue(e, target, side, depth);
    default:
      return UNKNOWN('unsupported expression');
  }
}

/** Bounded factors let the squeeze idea apply: a zero limit times a bounded factor is zero. */
function isBoundedFactor(e: Expr): boolean {
  if (e.kind === 'neg') return isBoundedFactor(e.arg);
  return e.kind === 'fn' && (e.name === 'sin' || e.name === 'cos' || e.name === 'atan' || e.name === 'tanh');
}

function binaryValue(e: Extract<Expr, { kind: 'bin' }>, target: Target, side: Side, depth: number): Value {
  const a = lawValue(e.left, target, side, depth + 1);
  const b = lawValue(e.right, target, side, depth + 1);
  switch (e.op) {
    case '+':
      return addValues(a, b);
    case '-':
      return addValues(a, negateValue(b));
    case '*':
      if (a.kind === 'finite' && isZeroValue(a) && isBoundedFactor(e.right)) return { kind: 'finite', expr: num(0), approx: 0, exact: a.exact };
      if (b.kind === 'finite' && isZeroValue(b) && isBoundedFactor(e.left)) return { kind: 'finite', expr: num(0), approx: 0, exact: b.exact };
      return multiplyValues(a, b);
    case '/':
      return divideValues(e, a, b, target, side);
    case '^':
      return powerValue(a, b);
  }
}

function rationalAtInfinity(form: RationalFunction, sign: 1 | -1): Value {
  const topDegree = degreeOf(form.num);
  const bottomDegree = degreeOf(form.den);
  if (topDegree < bottomDegree) return finiteValue(num(0));
  const ratio = rdiv(form.num[topDegree], form.den[bottomDegree]);
  if (topDegree === bottomDegree) return finiteValue(numR(ratio));
  const parity = (topDegree - bottomDegree) % 2 === 1 ? sign : 1;
  return INFINITE((Math.sign(toNumberR(ratio)) * parity) as 1 | -1);
}

function rationalLimit(form: RationalFunction, target: Target, side: Side): Value | null {
  if (degreeOf(form.den) < 0) return null;
  if (degreeOf(form.num) < 0) return finiteValue(num(0));
  if (target.kind === 'infinity') return rationalAtInfinity(form, target.sign);
  const c = exactRational(target.expr);
  if (!c) return null;
  const top = rootMultiplicity(form.num, c);
  const bottom = rootMultiplicity(form.den, c);
  const k = top.multiplicity - bottom.multiplicity;
  const topValue = evalPoly(top.reduced, c);
  const bottomValue = evalPoly(bottom.reduced, c);
  if (k === 0) return finiteValue(numR(rdiv(topValue, bottomValue)));
  if (k > 0) return finiteValue(num(0));
  const parity = (-k) % 2 === 1 ? side : 1;
  return INFINITE((Math.sign(toNumberR(topValue)) * Math.sign(toNumberR(bottomValue)) * parity) as 1 | -1);
}

function numericSamples(f: Expr, target: Target, side: Side): number[] {
  return NUMERIC_EXPONENTS.map((k) => (target.kind === 'point' ? evalAt(f, target.approx + side * 10 ** -k) : evalAt(f, target.sign * 10 ** k)));
}

/** Numerical evidence only: the result is labelled as an estimate and is never presented as proof. */
function numericValue(f: Expr, target: Target, side: Side): Value {
  const samples = numericSamples(f, target, side);
  const tail = samples.slice(-4);
  if (!tail.every(Number.isFinite)) return UNKNOWN('the function is undefined near this point');
  const spread = Math.max(...tail) - Math.min(...tail);
  if (spread <= 1e-6 * (1 + Math.abs(tail[3]))) {
    return { kind: 'finite', expr: null, approx: tail[3], exact: false };
  }
  const sign = Math.sign(tail[3]);
  const growing = tail.every((v, i) => i === 0 || Math.abs(v) > Math.abs(tail[i - 1]));
  if (growing && tail.every((v) => Math.sign(v) === sign) && Math.abs(tail[3]) > 1e4) {
    return INFINITE(sign as 1 | -1, false);
  }
  return UNKNOWN('the values near this point neither settle nor clearly grow');
}

const approachLabel = (target: Target, side: Side | 0): string => {
  if (target.kind === 'infinity') return target.sign === 1 ? 'x → +∞' : 'x → −∞';
  const point = formatExpr(target.expr);
  if (side === 0) return `x → ${point}`;
  return `x → ${point} from the ${side === 1 ? 'right' : 'left'}`;
};

function describeValue(v: Value): string {
  switch (v.kind) {
    case 'finite':
      return v.expr ? formatExpr(v.expr) : formatApprox(v.approx);
    case 'infinite':
      return v.sign === 1 ? '+∞' : '−∞';
    case 'none':
      return 'does not exist';
    default:
      return 'unresolved';
  }
}

function lHopital(f: Expr, target: Target, side: Side, depth: number): SideResult | null {
  if (depth > 3) return null;
  if (f.kind === 'bin' && f.op === '*') {
    const rewritten = bin('/', f.right, bin('/', num(1), f.left));
    return sideLimit(rewritten, target, side, depth + 1, 'Rewrite the product as a quotient so L\u2019Hôpital\u2019s rule applies.');
  }
  if (f.kind !== 'bin' || f.op !== '/') return null;
  const top = lawValue(f.left, target, side, 0);
  const bottom = lawValue(f.right, target, side, 0);
  const zeroForm = isZeroValue(top) && isZeroValue(bottom);
  const infiniteForm = top.kind === 'infinite' && bottom.kind === 'infinite';
  if (!zeroForm && !infiniteForm) return null;
  let dTop: Expr;
  let dBottom: Expr;
  try {
    dTop = simplify(differentiate(f.left).expr);
    dBottom = simplify(differentiate(f.right).expr);
  } catch (error) {
    if (error instanceof CalculusError) return null;
    throw error;
  }
  if (dBottom.kind === 'num' && isZeroR(dBottom.value)) return null;
  const inner = sideLimit(bin('/', dTop, dBottom), target, side, depth + 1, null);
  if (inner.value.kind !== 'finite' && inner.value.kind !== 'infinite') return null;
  const form = zeroForm ? 'both tend to 0' : 'both tend to infinity';
  return {
    side,
    value: inner.value,
    method: 'lhopital',
    steps: [
      `L\u2019Hôpital\u2019s rule: the numerator and denominator ${form}; both are differentiable, and the denominator's derivative is not identically zero.`,
      `The limit of the quotient of derivatives is ${describeValue(inner.value)}, so the original limit has the same value.`,
    ],
  };
}

function sideLimit(f: Expr, target: Target, side: Side, depth: number, note: string | null): SideResult {
  const steps = [`Approaching ${approachLabel(target, target.kind === 'infinity' ? 0 : side)}.`];
  if (note) steps.push(note);
  const form = rationalForm(f);
  const rational = form ? rationalLimit(form, target, side) : null;
  if (rational && rational.kind !== 'unknown') {
    return { side: target.kind === 'infinity' ? 0 : side, value: rational, method: 'rational', steps: [...steps, `The function is a rational function, so its limit comes from comparing the polynomial factors at the point.`] };
  }
  const value = lawValue(f, target, side, 0);
  if (value.kind === 'finite' || value.kind === 'infinite' || value.kind === 'none') {
    return { side: target.kind === 'infinity' ? 0 : side, value, method: 'laws', steps: [...steps, 'The limit laws for sums, products, quotients and standard functions give this value.'] };
  }
  if (depth <= 3 && f.kind === 'bin' && (f.op === '+' || f.op === '-')) {
    const left = sideLimit(f.left, target, side, depth + 1, null);
    const right = sideLimit(f.right, target, side, depth + 1, null);
    const combined = f.op === '+' ? addValues(left.value, right.value) : addValues(left.value, negateValue(right.value));
    if (combined.kind === 'finite' || combined.kind === 'infinite') {
      return { side: target.kind === 'infinity' ? 0 : side, value: combined, method: 'laws', steps: [...steps, 'Each term is handled separately, then the one-sided limits are added.'] };
    }
  }
  if (depth <= 3) {
    const hopital = lHopital(f, target, side, depth);
    if (hopital) return { ...hopital, side: target.kind === 'infinity' ? 0 : side, steps: [...steps, ...hopital.steps] };
  }
  const numeric = numericValue(f, target, side);
  return {
    side: target.kind === 'infinity' ? 0 : side,
    value: numeric.kind === 'unknown' && value.kind === 'unknown' ? value : numeric,
    method: 'numerical',
    steps: [...steps, 'No exact rule settled this limit, so the value comes from sampling the function very close to the point. This is numerical evidence, not a proof.'],
  };
}

function sidesAgree(a: Value, b: Value): boolean {
  if (a.kind !== 'finite' || b.kind !== 'finite') return false;
  if (a.expr?.kind === 'num' && b.expr?.kind === 'num') {
    return a.expr.value.numerator === b.expr.value.numerator && a.expr.value.denominator === b.expr.value.denominator;
  }
  return Math.abs(a.approx - b.approx) <= 1e-7 * (1 + Math.abs(a.approx));
}

export function computeLimit(f: Expr, target: Target, direction: Direction): LimitResult {
  if (target.kind === 'infinity') return conclude([sideLimit(f, target, 1, 0, null)], target, false);
  if (direction === 'left') return conclude([sideLimit(f, target, -1, 0, null)], target, false);
  if (direction === 'right') return conclude([sideLimit(f, target, 1, 0, null)], target, false);
  const left = sideLimit(f, target, -1, 0, null);
  const right = sideLimit(f, target, 1, 0, null);
  return conclude([left, right], target, true);
}

function conclude(sides: SideResult[], target: Target, twoSided: boolean): LimitResult {
  const steps = sides.flatMap((s) => s.steps);
  const values = sides.map((s) => s.value);
  const unresolvedSide = sides.find((s) => s.value.kind === 'unknown' || s.value.kind === 'indeterminate');
  const noneSide = sides.find((s) => s.value.kind === 'none');
  const label = approachLabel(target, 0);
  if (unresolvedSide) {
    return { verdict: 'unresolved', value: null, sides, steps, summary: `The limit as ${label} could not be settled.` };
  }
  if (noneSide) {
    return { verdict: 'does-not-exist', value: null, sides, steps, summary: `The limit as ${label} does not exist.` };
  }
  if (!twoSided) {
    const only = values[0];
    return conclusionFor(only, sides, steps, label);
  }
  const [a, b] = values;
  if (a.kind === 'finite' && b.kind === 'finite') {
    if (sidesAgree(a, b)) return conclusionFor(a, sides, steps, label);
    return { verdict: 'does-not-exist', value: null, sides, steps, summary: `The one-sided limits at this point differ, so the limit does not exist.` };
  }
  if (a.kind === 'infinite' && b.kind === 'infinite' && a.sign === b.sign) return conclusionFor(a, sides, steps, label);
  return { verdict: 'does-not-exist', value: null, sides, steps, summary: `The one-sided limits at this point disagree, so the limit does not exist.` };
}

function conclusionFor(v: Value, sides: SideResult[], steps: string[], label: string): LimitResult {
  if (v.kind === 'finite') {
    const precision = v.exact ? '' : ' (numerical estimate, not a proof)';
    return { verdict: 'exists', value: v, sides, steps, summary: `The limit as ${label} is ${describeValue(v)}${precision}.` };
  }
  if (v.kind === 'infinite') {
    const precision = v.exact ? '' : ' (numerical estimate, not a proof)';
    return { verdict: 'infinite', value: v, sides, steps, summary: `The limit as ${label} is ${describeValue(v)}${precision}.` };
  }
  return { verdict: 'unresolved', value: null, sides, steps, summary: `The limit as ${label} could not be settled.` };
}
