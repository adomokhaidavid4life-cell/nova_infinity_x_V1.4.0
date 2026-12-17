export interface PlotPoint {
  readonly x: number;
  readonly y: number;
}

export type PlotSegment = readonly PlotPoint[];

const MAX_REFINE_DEPTH = 14;
const BOUNDARY_ROUNDS = 60;

/**
 * Samples y = f(x) across [xMin, xMax] and returns connected pieces.
 * Undefined or off-scale values end a piece; a jump that persists after refinement also ends it,
 * so separate branches are never joined across a pole or a discontinuity.
 */
export function sampleFunction(
  f: (x: number) => number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  samples = 1200,
): PlotSegment[] {
  const ySpan = yMax - yMin;
  const cap = 50 * ySpan;
  const jumpLimit = 2 * ySpan;
  const valid = (y: number): boolean => Number.isFinite(y) && Math.abs(y) <= cap;
  const step = (xMax - xMin) / samples;
  const segments: PlotSegment[] = [];
  let current: PlotPoint[] = [];
  let previous: PlotPoint | null = null;
  let lastInvalidX: number | null = null;

  const flush = () => {
    if (current.length >= 2) segments.push(current);
    current = [];
  };

  for (let i = 0; i <= samples; i += 1) {
    const x = i === samples ? xMax : xMin + i * step;
    const point = { x, y: f(x) };

    if (!valid(point.y)) {
      if (previous) current.push(edgePoint(f, previous, x, valid));
      flush();
      previous = null;
      lastInvalidX = x;
      continue;
    }

    if (!previous) {
      if (lastInvalidX !== null) current.push(edgePoint(f, point, lastInvalidX, valid));
      current.push(point);
      previous = point;
      continue;
    }

    const linked = linkPoints(f, previous, point, MAX_REFINE_DEPTH, jumpLimit, valid);
    if (linked) {
      current.push(...linked, point);
    } else {
      flush();
      current.push(point);
    }
    previous = point;
    lastInvalidX = null;
  }

  flush();
  return segments;
}

/** Bisects towards the boundary of the valid region between a valid point and an invalid x. */
function edgePoint(f: (x: number) => number, valid: PlotPoint, invalidX: number, isValid: (y: number) => boolean): PlotPoint {
  let good = valid.x;
  let bad = invalidX;
  for (let round = 0; round < BOUNDARY_ROUNDS; round += 1) {
    const middle = (good + bad) / 2;
    if (middle === good || middle === bad) break;
    if (isValid(f(middle))) good = middle;
    else bad = middle;
  }
  return { x: good, y: f(good) };
}

/**
 * Returns the intermediate points that connect a and b, or null when the function jumps
 * between them and does not settle (a pole, a jump, or an undefined value in between).
 */
function linkPoints(
  f: (x: number) => number,
  a: PlotPoint,
  b: PlotPoint,
  depth: number,
  jumpLimit: number,
  isValid: (y: number) => boolean,
): PlotPoint[] | null {
  if (Math.abs(b.y - a.y) <= jumpLimit) return [];
  if (depth === 0) return null;
  const x = (a.x + b.x) / 2;
  const middle = { x, y: f(x) };
  if (!isValid(middle.y)) return null;
  const left = linkPoints(f, a, middle, depth - 1, jumpLimit, isValid);
  if (!left) return null;
  const right = linkPoints(f, middle, b, depth - 1, jumpLimit, isValid);
  if (!right) return null;
  return [...left, middle, ...right];
}
