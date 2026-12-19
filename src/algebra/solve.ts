import { type Rational } from '@/math/rational';
import { AlgebraError } from './errors';
import { analyseRoots, rootKey, rootValue, type Root } from './roots';
import {
  approxRat,
  evaluateAt,
  isZeroPoly,
  mulPoly,
  must,
  ratAdd,
  ratMul,
  ratSub,
  rat,
  subPoly,
  substitutePoly,
  toCoefficients,
  variablesOf,
  ZERO,
  isZeroRat,
  type Poly,
} from './polynomial';
import { ratDiv, simplifyRatio, type RatioExpr } from './ratio';
import { formatApprox, formatRational, formatRatio, formatRoot } from './format';
import { type AlgebraResult, type ResultLine } from './result';

export type Relation = '=' | '<' | '<=' | '>' | '>=';

export function differenceOf(lhs: RatioExpr, rhs: RatioExpr): RatioExpr {
  return simplifyRatio({
    num: subPoly(mulPoly(lhs.num, rhs.den), mulPoly(rhs.num, lhs.den)),
    den: mulPoly(lhs.den, rhs.den),
  });
}

function singleVariable(diff: RatioExpr): string | null {
  const names = [...new Set([...variablesOf(diff.num), ...variablesOf(diff.den)])];
  if (names.length > 1) {
    throw new AlgebraError(
      'This equation has more than one variable. Enter several equations separated by ; to solve a system',
      'unsupported'
    );
  }
  return names[0] ?? null;
}

function sameRoot(a: Root, b: Root): boolean {
  if (rootKey(a) === rootKey(b)) return true;
  return !a.exact && !b.exact && Math.abs(a.value - b.value) < 1e-9;
}

function totalDegreeOf(powers: Readonly<Record<string, number>>): number {
  return Object.values(powers).reduce((sum, p) => sum + p, 0);
}

function checkRoot(poly: Poly, name: string, root: Root): boolean {
  if (root.exact && root.b.numerator === 0n) return isZeroPoly(substitutePoly(poly, name, root.a));
  const value = rootValue(root);
  const scale = poly.terms.reduce(
    (sum, term) => sum + Math.abs(approxRat(term.coef)) * Math.max(1, Math.abs(value) ** totalDegreeOf(term.powers)),
    0
  );
  return Math.abs(evaluateAt(poly, { [name]: value })) <= 1e-8 * (1 + scale);
}

function rootLines(name: string, root: Root): ResultLine[] {
  if (!root.exact) return [{ label: 'Approximate', value: `${name} ≈ ${formatApprox(root)}`, tone: 'approx' }];
  const exactLine: ResultLine = { label: 'Exact', value: `${name} = ${formatRoot(root)}`, tone: 'exact' };
  if (root.b.numerator === 0n) return [exactLine];
  return [exactLine, { label: 'Decimal', value: `${name} ≈ ${formatApprox(root)}`, tone: 'approx' }];
}

const METHOD_NOTES: Record<number, string> = {
  1: 'Linear: isolate the variable by undoing the operations applied to it.',
  2: 'Quadratic: use the formula x = (-b ± √(b² - 4ac)) / 2a, after collecting terms.',
};

export function solveEquation(lhs: RatioExpr, rhs: RatioExpr): AlgebraResult {
  const diff = differenceOf(lhs, rhs);
  const name = singleVariable(diff) ?? 'x';
  const steps = [`Bring every term to one side: ${formatRatio(diff)} = 0`];
  const notes: string[] = [];
  const numCoefs = toCoefficients(diff.num, name);
  const excluded = variablesOf(diff.den).length > 0 ? analyseRoots(toCoefficients(diff.den, name)).roots.map((e) => e.root) : [];
  if (excluded.length > 0) {
    steps.push('Multiply through by the denominator, which rules out the values that make it zero');
    notes.push(`Excluded values: ${excluded.map((root) => `${name} ≠ ${formatRoot(root)}`).join(', ')}`);
  }

  const degree = numCoefs.length - 1;
  if (degree <= 0) {
    const holds = numCoefs.length === 0;
    return {
      title: 'Equation',
      lines: [{ label: 'Result', value: holds ? 'Every allowed value is a solution' : 'No solution', tone: 'exact' }],
      steps,
      notes,
    };
  }
  steps.push(METHOD_NOTES[degree] ?? `Degree ${degree}: look for rational roots, divide them out, then solve what remains`);

  const analysis = analyseRoots(numCoefs);
  if (!analysis.exact) {
    notes.push('Some solutions have no exact form here, so they are numerical approximations and repeated roots may be missed.');
  }
  const candidates = analysis.roots.map((entry) => entry.root).filter((root) => !excluded.some((e) => sameRoot(e, root)));
  const verified = candidates.filter((root) => checkRoot(diff.num, name, root));
  if (verified.length < candidates.length) notes.push('Some candidate solutions failed the substitution check and were removed.');
  if (verified.length > 0) notes.push('Each solution was substituted back into the equation and checked.');

  const lines: ResultLine[] = verified.length === 0
    ? [{ label: 'Result', value: 'No solution', tone: 'exact' }]
    : verified.flatMap((root) => rootLines(name, root));
  return { title: 'Solutions', lines, steps, notes };
}

interface Boundary {
  readonly root: Root;
  readonly isDenominator: boolean;
}

function samplePoint(left: number | null, right: number | null): Rational {
  if (left === null && right === null) return ZERO;
  if (right === null) return rat(BigInt(Math.floor(left!) + 1));
  if (left === null) return rat(BigInt(Math.ceil(right) - 1));
  return rat(BigInt(Math.round(((left + right) / 2) * 1e9)), 1_000_000_000n);
}

function signAt(poly: Poly, name: string, point: Rational): number {
  const value = substitutePoly(poly, name, point);
  if (isZeroPoly(value)) return 0;
  return value.terms[0].coef.numerator < 0n ? -1 : 1;
}

function intervalText(from: Boundary | null, to: Boundary | null, includeFrom: boolean, includeTo: boolean): string {
  const left = from === null ? '(-∞' : `${includeFrom ? '[' : '('}${formatRoot(from.root)}`;
  const right = to === null ? '∞)' : `${formatRoot(to.root)}${includeTo ? ']' : ')'}`;
  return `${left}, ${right}`;
}

export function solveInequality(lhs: RatioExpr, rhs: RatioExpr, relation: Relation): AlgebraResult {
  const diff = differenceOf(lhs, rhs);
  const name = singleVariable(diff) ?? 'x';
  const steps = [`Bring every term to one side: ${formatRatio(diff)} ${relation} 0`];
  const notes: string[] = [];
  const numRoots = analyseRoots(toCoefficients(diff.num, name));
  const denRoots = variablesOf(diff.den).length > 0 ? analyseRoots(toCoefficients(diff.den, name)).roots : [];
  if (!numRoots.exact || denRoots.some((e) => !e.root.exact)) notes.push('Some boundary values are numerical approximations.');

  const sorted: Boundary[] = [
    ...numRoots.roots.map((e) => ({ root: e.root, isDenominator: false })),
    ...denRoots.map((e) => ({ root: e.root, isDenominator: true })),
  ].sort((a, b) => rootValue(a.root) - rootValue(b.root));
  const boundaries = sorted.filter((b, i) => i === 0 || Math.abs(rootValue(b.root) - rootValue(sorted[i - 1].root)) > 1e-12);
  steps.push(
    boundaries.length === 0
      ? 'There are no boundary values, so the sign is the same everywhere'
      : `Boundary values where the expression is zero or undefined: ${boundaries.map((b) => formatRoot(b.root)).join(', ')}`
  );

  const wantPositive = relation === '>' || relation === '>=';
  const nonStrict = relation === '<=' || relation === '>=';
  const satisfiedIntervals: boolean[] = [];
  const pieces: string[] = [];
  for (let i = 0; i <= boundaries.length; i++) {
    const from = i === 0 ? null : boundaries[i - 1];
    const to = i === boundaries.length ? null : boundaries[i];
    const sample = samplePoint(from ? rootValue(from.root) : null, to ? rootValue(to.root) : null);
    const sign = signAt(diff.num, name, sample) * (variablesOf(diff.den).length === 0 ? 1 : signAt(diff.den, name, sample));
    if (sign === 0) notes.push('The sign could not be tested exactly at a sample point.');
    const satisfied = wantPositive ? sign > 0 : sign < 0;
    satisfiedIntervals.push(satisfied);
    steps.push(`${intervalText(from, to, false, false)}: the expression is ${sign > 0 ? 'positive' : sign < 0 ? 'negative' : 'zero'}`);
    if (satisfied) {
      pieces.push(
        intervalText(
          from,
          to,
          from !== null && nonStrict && !from.isDenominator,
          to !== null && nonStrict && !to.isDenominator
        )
      );
    }
  }

  if (nonStrict) {
    boundaries.forEach((boundary, k) => {
      if (boundary.isDenominator || satisfiedIntervals[k] || satisfiedIntervals[k + 1]) return;
      pieces.push(`{${formatRoot(boundary.root)}}`);
    });
  }

  if (boundaries.some((b) => b.isDenominator)) notes.push('Values that make the denominator zero are always excluded.');
  const lines: ResultLine[] = pieces.length === 0
    ? [{ label: 'Solution', value: 'No solution', tone: 'exact' }]
    : [{
        label: 'Solution',
        value: `${name} ∈ ${pieces.join(' ∪ ')}`,
        tone: numRoots.exact && denRoots.every((e) => e.root.exact) ? 'exact' : 'approx',
      }];
  return { title: 'Inequality', lines, steps, notes };
}

function linearRow(poly: Poly, names: string[]): Rational[] {
  const width = names.length + 1;
  const row: Rational[] = Array.from({ length: width }, () => ZERO);
  for (const term of poly.terms) {
    const name = Object.keys(term.powers)[0];
    const index = name === undefined ? width - 1 : names.indexOf(name);
    row[index] = ratAdd(row[index], term.coef);
  }
  row[width - 1] = must({ numerator: -row[width - 1].numerator, denominator: row[width - 1].denominator });
  return row;
}

export function solveSystem(equations: RatioExpr[]): AlgebraResult {
  const polys = equations.map((eq) => {
    if (variablesOf(eq.den).length > 0) {
      throw new AlgebraError('Systems must be written without variables in denominators', 'unsupported');
    }
    if (eq.num.terms.some((term) => totalDegreeOf(term.powers) > 1)) {
      throw new AlgebraError('Only linear systems are supported for now', 'unsupported');
    }
    return eq.num;
  });
  const names = [...new Set(polys.flatMap((p) => variablesOf(p)))].sort();
  const rows = polys.map((poly) => linearRow(poly, names));
  const width = names.length + 1;
  const steps = rows.map((row, i) => {
    const left = names.map((n, j) => (row[j].numerator === 0n ? null : `${formatRational(row[j])}${n}`)).filter(Boolean).join(' + ');
    return `Equation ${i + 1} as a linear form: ${left || '0'} = ${formatRational(row[width - 1])}`;
  });

  const pivots: number[] = [];
  let r = 0;
  for (let c = 0; c < names.length && r < rows.length; c++) {
    const pivot = rows.findIndex((row, idx) => idx >= r && !isZeroRat(row[c]));
    if (pivot === -1) continue;
    [rows[r], rows[pivot]] = [rows[pivot], rows[r]];
    const lead = rows[r][c];
    rows[r] = rows[r].map((value) => ratDiv(value, lead));
    for (let i = 0; i < rows.length; i++) {
      if (i === r || isZeroRat(rows[i][c])) continue;
      const factor = rows[i][c];
      rows[i] = rows[i].map((value, j) => ratSub(value, ratMul(factor, rows[r][j])));
    }
    pivots.push(c);
    r++;
  }
  steps.push('Eliminate variables with row operations until each variable has a single pivot');

  const inconsistent = rows.some((row) => row.slice(0, -1).every(isZeroRat) && !isZeroRat(row[width - 1]));
  if (inconsistent) {
    return {
      title: 'System solution',
      lines: [{ label: 'Result', value: 'No solution (the equations contradict each other)', tone: 'exact' }],
      steps,
      notes: [],
    };
  }

  const free = names.map((_, j) => j).filter((j) => !pivots.includes(j));
  const lines: ResultLine[] = pivots.map((c, i) => {
    const constant = rows[i][width - 1];
    const terms = free
      .map((f) => ({ f, coef: rows[i][f] }))
      .filter(({ coef }) => !isZeroRat(coef))
      .map(({ f, coef }) => `${formatRational({ numerator: -coef.numerator, denominator: coef.denominator })}${names[f]}`);
    const parts = isZeroRat(constant) && terms.length > 0 ? terms : [formatRational(constant), ...terms].filter((t) => t !== '0');
    return { label: names[c], value: `${names[c]} = ${parts.join(' + ').replace(/\+ -/g, '- ') || '0'}`, tone: 'exact' };
  });
  const notes = free.length === 0 ? [] : [`Infinitely many solutions: ${free.map((f) => names[f]).join(', ')} can take any value.`];
  return { title: 'System solution', lines, steps, notes };
}
