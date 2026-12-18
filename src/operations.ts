import { type Rational } from '@/math/rational';
import { AlgebraError } from './errors';
import { formatDecimal, formatPoly, formatRational, formatRatio } from './format';
import { factorPolynomial } from './factor';
import { parseAlgebra } from './parser';
import { differenceOf, solveEquation, solveInequality, solveSystem, type Relation } from './solve';
import { divideCoefficients, ratDiv, simplifyRatio, trimCoefficients, type RatioExpr } from './ratio';
import { isZeroPoly, substitutePoly, toCoefficients, variablesOf, ZERO, fromCoefficients, type Poly } from './polynomial';
import { type AlgebraResult, type ResultLine } from './result';

export type AlgebraOperation = 'simplify' | 'factor' | 'solve' | 'divide' | 'substitute';

export const OPERATION_LABELS: Record<AlgebraOperation, string> = {
  simplify: 'Simplify & expand',
  factor: 'Factor',
  solve: 'Solve',
  divide: 'Divide',
  substitute: 'Substitute',
};

function constantValue(ratio: RatioExpr): Rational | null {
  if (variablesOf(ratio.num).length > 0 || variablesOf(ratio.den).length > 0) return null;
  if (isZeroPoly(ratio.num)) return ZERO;
  return ratDiv(ratio.num.terms[0].coef, ratio.den.terms[0].coef);
}

function singleName(...polys: Poly[]): string {
  const names = [...new Set(polys.flatMap((p) => variablesOf(p)))];
  if (names.length > 1) throw new AlgebraError('Use one variable for this operation', 'unsupported');
  return names[0] ?? 'x';
}

function simplifyOperation(input: string): AlgebraResult {
  const ratio = parseAlgebra(input);
  const value = constantValue(ratio);
  const lines: ResultLine[] = [{ label: 'Simplified', value: formatRatio(ratio), tone: 'exact' }];
  if (value) lines.push({ label: 'Decimal', value: `≈ ${formatDecimal(value)}`, tone: 'approx' });
  return {
    title: 'Simplified expression',
    lines,
    steps: [
      'Expand brackets and multiply out products',
      `Collect like terms in the numerator: ${formatPoly(ratio.num)}`,
      ...(variablesOf(ratio.den).length > 0 ? [`Denominator: ${formatPoly(ratio.den)}`] : []),
    ],
    notes: variablesOf(ratio.den).length > 0 ? ['Common factors of the numerator and denominator were cancelled where possible.'] : [],
  };
}

function isSingleGroup(text: string): boolean {
  if (!text.startsWith('(')) return false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') depth--;
    if (depth === 0) return i === text.length - 1;
  }
  return false;
}

function factorOperation(input: string): AlgebraResult {
  const ratio = parseAlgebra(input);
  const top = factorPolynomial(ratio.num);
  const bottom = variablesOf(ratio.den).length > 0 ? factorPolynomial(ratio.den) : null;
  const text = bottom ? `${top.text}/${isSingleGroup(bottom.text) || /^[^\s()]+$/.test(bottom.text) ? bottom.text : `(${bottom.text})`}` : top.text;


  const complete = top.complete && (bottom ? bottom.complete : true);
  return {
    title: 'Factored form',
    lines: [{ label: 'Factored', value: text, tone: complete ? 'exact' : 'approx' }],
    steps: [
      'Find the rational roots and divide them out, one factor at a time',
      'Complete any remaining quadratic using the quadratic formula',
    ],
    notes: complete
      ? ['Every factor was found exactly.']
      : ['Some roots have no exact form, so those factors are shown as approximations.'],
  };
}

function divideOperation(input: string): AlgebraResult {
  const ratio = parseAlgebra(input);
  if (variablesOf(ratio.den).length === 0) {
    const value = constantValue(ratio);
    return {
      title: 'Division',
      lines: [{ label: 'Quotient', value: formatRatio(ratio), tone: 'exact' }, ...(value ? [{ label: 'Decimal', value: `≈ ${formatDecimal(value)}`, tone: 'approx' as const }] : [])],
      steps: ['Divide every term of the numerator by the number in the denominator'],
      notes: [],
    };
  }
  const name = singleName(ratio.num, ratio.den);
  const dividend = toCoefficients(ratio.num, name);
  const divisor = toCoefficients(ratio.den, name);
  const { quotient, remainder } = divideCoefficients(dividend, divisor);
  const quotientPoly = fromCoefficients(trimCoefficients(quotient), name);
  const remainderPoly = fromCoefficients(trimCoefficients(remainder), name);
  const remainderZero = isZeroPoly(remainderPoly);
  const quotientText = formatPoly(quotientPoly);
  const remainderText = remainderZero ? '' : ` + (${formatPoly(remainderPoly)})/(${formatPoly(ratio.den)})`;
  return {
    title: 'Polynomial division',
    lines: [
      { label: 'Quotient', value: quotientText, tone: 'exact' },
      { label: 'Remainder', value: remainderZero ? '0 (exact division)' : formatPoly(remainderPoly), tone: 'exact' },
      { label: 'Result', value: `${quotientText}${remainderText}`, tone: 'exact' },
    ],
    steps: [
      'Divide the leading term of the numerator by the leading term of the denominator',
      'Multiply the denominator by that term, subtract, and repeat with what remains',
    ],
    notes: remainderZero ? [] : [`Valid for all ${name} except the values that make ${formatPoly(ratio.den)} zero.`],
  };
}

function parseSubstitutions(text: string): Map<string, Rational> {
  const values = new Map<string, Rational>();
  for (const part of text.split(/[,;]/).map((p) => p.trim()).filter(Boolean)) {
    const match = /^([a-zA-Z])\s*=\s*(.+)$/.exec(part);
    if (!match) throw new AlgebraError(`Write each value as name = number, for example x = 2 (got "${part}")`, 'syntax');
    const value = constantValue(parseAlgebra(match[2]));
    if (!value) throw new AlgebraError(`The value for ${match[1]} must be a number`, 'syntax');
    values.set(match[1].toLowerCase(), value);
  }
  return values;
}

function substituteOperation(input: string, substitutions: string): AlgebraResult {
  const values = parseSubstitutions(substitutions);
  if (values.size === 0) throw new AlgebraError('Enter at least one value, for example x = 2', 'syntax');
  let ratio = parseAlgebra(input);
  const steps: string[] = [];
  for (const [name, value] of values) {
    ratio = { num: substitutePoly(ratio.num, name, value), den: substitutePoly(ratio.den, name, value) };
    steps.push(`Replace ${name} with ${formatRational(value)}`);
  }
  if (isZeroPoly(ratio.den)) throw new AlgebraError('The denominator becomes zero at these values, so the expression is undefined', 'domain');
  const simplified = simplifyRatio(ratio);
  const value = constantValue(simplified);
  return {
    title: 'Substitution',
    lines: value
      ? [
          { label: 'Exact', value: formatRational(value), tone: 'exact' },
          { label: 'Decimal', value: `≈ ${formatDecimal(value)}`, tone: 'approx' },
        ]
      : [{ label: 'Simplified', value: formatRatio(simplified), tone: 'exact' }],
    steps,
    notes: [],
  };
}

export function splitRelation(source: string): { lhs: RatioExpr; rhs: RatioExpr; relation: Relation } {
  const normalized = source.replace(/≤/g, '<=').replace(/≥/g, '>=');
  const matches = [...normalized.matchAll(/<=|>=|<|>|=/g)];
  if (matches.length === 0) return { lhs: parseAlgebra(normalized), rhs: parseAlgebra('0'), relation: '=' };
  if (matches.length > 1) throw new AlgebraError('Use only one = or inequality sign in each equation', 'syntax');
  const [match] = matches;
  const index = match.index ?? 0;
  return {
    lhs: parseAlgebra(normalized.slice(0, index)),
    rhs: parseAlgebra(normalized.slice(index + match[0].length)),
    relation: match[0] as Relation,
  };
}

function solveOperation(input: string): AlgebraResult {
  const pieces = input.split(/;|\n/).map((p) => p.trim()).filter(Boolean);
  if (pieces.length === 0) throw new AlgebraError('Enter an equation or inequality to solve', 'syntax');
  if (pieces.length > 1) {
    const equations = pieces.map((piece) => {
      const { lhs, rhs, relation } = splitRelation(piece);
      if (relation !== '=') throw new AlgebraError('Systems can only use = signs', 'unsupported');
      return differenceOf(lhs, rhs);
    });
    return solveSystem(equations);
  }
  const { lhs, rhs, relation } = splitRelation(pieces[0]);
  return relation === '=' ? solveEquation(lhs, rhs) : solveInequality(lhs, rhs, relation);
}

export function runOperation(operation: AlgebraOperation, input: string, substitutions = ''): AlgebraResult {
  if (input.trim() === '') throw new AlgebraError('Enter an expression to work with', 'syntax');
  switch (operation) {
    case 'simplify':
      return simplifyOperation(input);
    case 'factor':
      return factorOperation(input);
    case 'divide':
      return divideOperation(input);
    case 'substitute':
      return substituteOperation(input, substitutions);
    case 'solve':
      return solveOperation(input);
  }
}
