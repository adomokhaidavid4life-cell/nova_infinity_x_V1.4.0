import { CalculusError } from '@/calculus/errors';
import { computeDefinite } from '@/calculus/definite';
import { differentiate } from '@/calculus/differentiate';
import { parseBound, parseExpression, type Expr } from '@/calculus/expr';
import { formatApprox, formatExpr } from '@/calculus/format';
import { computeImproper, type ImproperVerdict } from '@/calculus/improper';
import { integrateIndefinite } from '@/calculus/integrate';
import { simplify } from '@/calculus/simplify';
import { parseTarget } from '@/calculus/bounds';
import type { ResultLine } from '@/algebra/result';
import type { CalculusOutput, CalculusValues, TabId } from './calculusConfig';
import { runBehaviour, runLimit } from './calculusBehaviourRunners';

const IMPROPER_VERDICTS: Record<ImproperVerdict, string> = {
  convergent: 'Converges',
  divergent: 'Diverges',
  unresolved: 'Could not be settled',
};

const requireFunction = (text: string): Expr => {
  if (text.trim() === '') throw new CalculusError('Enter a function of x.', 'syntax');
  return parseExpression(text.trim());
};

function runDerivative(order: number, expr: string): CalculusOutput {
  let current = requireFunction(expr);
  const steps: string[] = [];
  for (let step = 0; step < order; step += 1) {
    const derivation = differentiate(current);
    steps.push(...derivation.steps);
    current = simplify(derivation.expr);
  }
  const prime = "'".repeat(order);
  return {
    title: order === 1 ? 'First derivative' : `Derivative of order ${order}`,
    lines: [{ label: `f${prime}(x)`, value: formatExpr(current), tone: 'exact' }],
    steps,
    notes: ['Derivatives are exact symbolic results from the differentiation rules.'],
  };
}

function runIndefinite(expr: string): CalculusOutput {
  const result = integrateIndefinite(requireFunction(expr));
  return {
    title: 'Indefinite integral',
    lines: [{ label: '∫ f(x) dx', value: `${formatExpr(result.expr)} + C`, tone: 'exact' }],
    steps: result.steps,
    notes: ['The antiderivative was checked by comparing its slope with the integrand at sample points. That check is numerical evidence, and the constant C can be any real number.'],
  };
}

function runDefinite(expr: string, lower: string, upper: string): CalculusOutput {
  const outcome = computeDefinite(requireFunction(expr), parseBound(lower), parseBound(upper));
  const title = 'Definite integral';
  if (outcome.kind === 'failed') throw new CalculusError(outcome.reason, 'unsupported');
  if (outcome.kind === 'exact') {
    return {
      title,
      lines: [
        { label: 'Exact value', value: formatExpr(simplify(outcome.value)), tone: 'exact' },
        { label: 'Decimal approximation', value: formatApprox(outcome.approx), tone: 'info' },
      ],
      steps: outcome.steps,
      notes: ['The exact value was cross-checked against Simpson’s rule before it was shown.'],
    };
  }
  return {
    title,
    lines: [{ label: 'Numerical estimate', value: `${formatApprox(outcome.approx)} (error about ${formatApprox(outcome.error)})`, tone: 'approx' }],
    steps: outcome.steps,
    notes: ['No exact antiderivative settled this integral, so the value is a numerical estimate and not an exact result.'],
  };
}

function runImproper(expr: string, lower: string, upper: string): CalculusOutput {
  const result = computeImproper(requireFunction(expr), parseTarget(lower.trim()), parseTarget(upper.trim()));
  const lines: ResultLine[] = [{ label: 'Verdict', value: IMPROPER_VERDICTS[result.verdict], tone: 'info' }];
  if (result.value) {
    lines.push({ label: 'Value', value: formatExpr(simplify(result.value)), tone: 'exact' });
  } else if (result.approx !== null) {
    lines.push({ label: 'Value', value: formatApprox(result.approx), tone: 'approx' });
  }
  return {
    title: 'Improper integral',
    lines,
    steps: result.steps,
    notes: [
      result.summary,
      ...result.pieces.map((piece) => `${piece.description}: ${IMPROPER_VERDICTS[piece.verdict]}`),
    ],
  };
}

export function runCalculus(tab: TabId, operation: string, values: CalculusValues): CalculusOutput {
  switch (tab) {
    case 'differentiate':
      return runDerivative(Number(operation), values.expr);
    case 'integrate':
      return runIndefinite(values.expr);
    case 'definite':
      return runDefinite(values.expr, values.lower, values.upper);
    case 'limits':
      return runLimit(values.expr, values.point, operation);
    case 'behaviour':
      return runBehaviour(operation, values.expr, values.point);
    case 'improper':
      return runImproper(values.expr, values.lower, values.upper);
  }
}
