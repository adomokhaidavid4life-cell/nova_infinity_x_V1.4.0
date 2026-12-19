import { parseTarget, type Direction } from '@/calculus/bounds';
import { analysePoint, findAsymptotes } from '@/calculus/continuity';
import { CalculusError } from '@/calculus/errors';
import { formatApprox, formatExpr } from '@/calculus/format';
import { parseBound, parseExpression } from '@/calculus/expr';
import { computeLimit, type Value } from '@/calculus/limits';
import { analyseShape, type Extremum } from '@/calculus/shape';
import { simplify } from '@/calculus/simplify';
import type { Span } from '@/calculus/scan';
import type { ResultLine } from '@/algebra/result';
import type { CalculusOutput } from './calculusConfig';

const CONTINUITY_LABELS: Record<string, string> = {
  continuous: 'Continuous',
  removable: 'Removable discontinuity',
  jump: 'Jump discontinuity',
  infinite: 'Infinite discontinuity',
  'no-limit': 'No limit',
};

const requireText = (text: string): string => {
  if (text.trim() === '') throw new CalculusError('Enter a function of x.', 'syntax');
  return text.trim();
};

function valueText(value: Value): { text: string; exact: boolean } | null {
  if (value.kind === 'finite') {
    return { text: value.expr ? formatExpr(simplify(value.expr)) : formatApprox(value.approx), exact: value.exact };
  }
  if (value.kind === 'infinite') return { text: value.sign > 0 ? '+∞' : '−∞', exact: value.exact };
  return null;
}

export function runLimit(expr: string, point: string, direction: string): CalculusOutput {
  const target = parseTarget(requireText(point));
  const result = computeLimit(parseExpression(requireText(expr)), target, direction as Direction);
  const shown = result.value ? valueText(result.value) : null;
  const numerical = result.sides.some((side) => side.method === 'numerical');
  const line: ResultLine = shown
    ? { label: 'Limit', value: shown.text, tone: shown.exact ? 'exact' : 'approx' }
    : {
        label: 'Limit',
        value: result.verdict === 'does-not-exist' ? 'Does not exist' : 'Could not be settled',
        tone: 'info',
      };
  const notes = [result.summary];
  if (numerical) notes.push('Part of this result is a numerical estimate from sampling near the point, not a proof.');
  return {
    title: `Limit as x → ${requireText(point)}`,
    lines: [line],
    steps: result.steps,
    notes,
  };
}

function formatSpans(spans: readonly Span[]): string {
  if (spans.length === 0) return 'None found';
  return spans.map((span) => `${formatApprox(span.from)} to ${formatApprox(span.to)}`).join('; ');
}

function formatExtrema(extrema: readonly Extremum[]): string {
  if (extrema.length === 0) return 'None found';
  return extrema
    .map((item) => `${item.kind} at x ≈ ${formatApprox(item.x)}, y ≈ ${formatApprox(item.y)}`)
    .join('; ');
}

function continuityOutput(expr: string, point: string): CalculusOutput {
  const analysis = analysePoint(parseExpression(requireText(expr)), parseBound(requireText(point)));
  return {
    title: `Continuity at x = ${requireText(point)}`,
    lines: [{ label: 'Classification', value: CONTINUITY_LABELS[analysis.kind] ?? analysis.kind, tone: 'info' }],
    steps: analysis.steps,
    notes: [analysis.summary],
  };
}

function asymptoteOutput(expr: string): CalculusOutput {
  const asymptotes = findAsymptotes(parseExpression(requireText(expr)));
  const lines: ResultLine[] = asymptotes.map((item) => ({
    label: `${item.kind[0].toUpperCase()}${item.kind.slice(1)} asymptote`,
    value: item.equation,
    tone: item.method === 'exact' ? 'exact' : 'approx',
  }));
  return {
    title: 'Asymptotes',
    lines: lines.length > 0 ? lines : [{ label: 'Asymptotes', value: 'None found', tone: 'info' }],
    steps: asymptotes.flatMap((item) => item.steps),
    notes: ['Exact asymptotes come from exact limits. Asymptotes marked as approximate are numerical estimates.'],
  };
}

function shapeOutput(expr: string): CalculusOutput {
  const report = analyseShape(parseExpression(requireText(expr)));
  const lines: ResultLine[] = [
    { label: 'First derivative f′(x)', value: report.derivative, tone: 'exact' },
    { label: 'Critical points', value: report.criticalPoints.length > 0 ? report.criticalPoints.map(formatApprox).join(', ') : 'None found', tone: 'approx' },
    { label: 'Extrema', value: formatExtrema(report.extrema), tone: 'approx' },
    { label: 'Increasing', value: formatSpans(report.increasing), tone: 'approx' },
    { label: 'Decreasing', value: formatSpans(report.decreasing), tone: 'approx' },
    { label: 'Inflection points', value: report.inflections.length > 0 ? report.inflections.map(formatApprox).join(', ') : 'None found', tone: 'approx' },
    { label: 'Concave up', value: formatSpans(report.concaveUp), tone: 'approx' },
    { label: 'Concave down', value: formatSpans(report.concaveDown), tone: 'approx' },
  ];
  return {
    title: 'Shape of the graph',
    lines,
    steps: report.steps,
    notes: ['Critical points, extrema and intervals are located numerically on [−50, 50]. They are findings from sampling, not proofs.'],
  };
}

export function runBehaviour(operation: string, expr: string, point: string): CalculusOutput {
  if (operation === 'continuity') return continuityOutput(expr, point);
  if (operation === 'asymptotes') return asymptoteOutput(expr);
  return shapeOutput(expr);
}
