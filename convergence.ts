const NOISE_FLOOR = 1e-13;

/**
 * Observed order of convergence p from the last three usable errors, using
 * p = ln(e[k+1] / e[k]) / ln(e[k] / e[k-1]). Errors at or below the floating-point noise floor are ignored,
 * and so are sequences that are not shrinking. Returns null when there is not enough clean data.
 */
export function observedOrder(errors: readonly number[]): number | null {
  const usable = errors.filter((error) => Number.isFinite(error) && error > NOISE_FLOOR);
  if (usable.length < 3) return null;
  const [previous, current, next] = usable.slice(-3);
  if (!(previous > current && current > next)) return null;
  const order = Math.log(next / current) / Math.log(current / previous);
  return Number.isFinite(order) ? order : null;
}

/** Ratio of the last two usable errors, the asymptotic rate of a linearly convergent method. */
export function linearRate(errors: readonly number[]): number | null {
  const usable = errors.filter((error) => Number.isFinite(error) && error > NOISE_FLOOR);
  if (usable.length < 2) return null;
  const [current, next] = usable.slice(-2);
  return current > 0 ? next / current : null;
}

/** log10 of an error for plotting, floored so that an exact zero does not become minus infinity. */
export const log10Error = (error: number): number => Math.log10(Math.max(error, 1e-17));
