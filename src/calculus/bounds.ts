import { CalculusError } from './errors';
import { isInfinityText, parseExpression, type Expr } from './expr';
import { evalAt } from './evaluate';
import { dependsOnX } from './simplify';

export type Side = -1 | 1;
export type Direction = 'both' | 'left' | 'right';

export type Target =
  | { readonly kind: 'point'; readonly expr: Expr; readonly approx: number }
  | { readonly kind: 'infinity'; readonly sign: 1 | -1 };

export const pointTarget = (expr: Expr): Target => {
  if (dependsOnX(expr)) throw new CalculusError('The point must be a number, not an expression in x.', 'domain');
  return { kind: 'point', expr, approx: evalAt(expr, 0) };
};

/** Reads a limit point or bound such as "2", "pi", "-inf" or "∞". */
export function parseTarget(text: string): Target {
  const sign = isInfinityText(text);
  if (sign !== 0) return { kind: 'infinity', sign };
  return pointTarget(parseExpression(text));
}

/** Samples the sign of e just beside the target, to decide which infinity a quotient approaches. */
export function signNear(e: Expr, target: Target, side: Side): 1 | -1 | 0 {
  const points =
    target.kind === 'point'
      ? [1e-7, 1e-9].map((h) => target.approx + side * h)
      : [1e7, 1e9].map((v) => target.sign * v);
  const signs = points.map((x) => Math.sign(evalAt(e, x)));
  if (signs[0] === 0 || signs[0] !== signs[1]) return 0;
  return signs[0] as 1 | -1;
}
