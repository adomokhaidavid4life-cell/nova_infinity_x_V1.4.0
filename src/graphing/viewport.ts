export interface Viewport {
  readonly xMin: number;
  readonly xMax: number;
  readonly yMin: number;
  readonly yMax: number;
}

export const MIN_SPAN = 1e-9;
export const MAX_SPAN = 1e9;

export const equalScaleViewport = (width: number, height: number, centerX = 0, centerY = 0, xSpan = 20): Viewport => {
  const ySpan = (xSpan * height) / Math.max(width, 1);
  return {
    xMin: centerX - xSpan / 2,
    xMax: centerX + xSpan / 2,
    yMin: centerY - ySpan / 2,
    yMax: centerY + ySpan / 2,
  };
};

export const isValidRange = (min: number, max: number): boolean =>
  Number.isFinite(min) && Number.isFinite(max) && max - min >= MIN_SPAN && max - min <= MAX_SPAN;

export function toScreen(view: Viewport, width: number, height: number, x: number, y: number): { px: number; py: number } {
  return {
    px: ((x - view.xMin) / (view.xMax - view.xMin)) * width,
    py: height - ((y - view.yMin) / (view.yMax - view.yMin)) * height,
  };
}

export function toWorld(view: Viewport, width: number, height: number, px: number, py: number): { x: number; y: number } {
  return {
    x: view.xMin + (px / width) * (view.xMax - view.xMin),
    y: view.yMin + ((height - py) / height) * (view.yMax - view.yMin),
  };
}

const clampScale = (span: number, factor: number): number => {
  const next = span * factor;
  return Math.min(MAX_SPAN, Math.max(MIN_SPAN, next)) / span;
};

/** Zooms about a world point so that the point stays where it is on screen. factor > 1 zooms in. */
export function zoomAbout(view: Viewport, factor: number, anchorX: number, anchorY: number): Viewport {
  const xScale = clampScale(view.xMax - view.xMin, 1 / factor);
  const yScale = clampScale(view.yMax - view.yMin, 1 / factor);
  return {
    xMin: anchorX - (anchorX - view.xMin) * xScale,
    xMax: anchorX + (view.xMax - anchorX) * xScale,
    yMin: anchorY - (anchorY - view.yMin) * yScale,
    yMax: anchorY + (view.yMax - anchorY) * yScale,
  };
}

export function panBy(view: Viewport, dx: number, dy: number): Viewport {
  return { xMin: view.xMin + dx, xMax: view.xMax + dx, yMin: view.yMin + dy, yMax: view.yMax + dy };
}

const NICE_MULTIPLES = [1, 2, 5, 10];

export function niceStep(span: number, targetTicks = 8): number {
  const raw = span / targetTicks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalised = raw / magnitude;
  const multiple = NICE_MULTIPLES.find((candidate) => normalised <= candidate) ?? 10;
  return multiple * magnitude;
}

export function gridTicks(min: number, max: number, targetTicks = 8): number[] {
  const step = niceStep(max - min, targetTicks);
  const first = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let value = first; value <= max + step * 1e-9; value += step) {
    ticks.push(Number(value.toPrecision(12)));
    if (ticks.length > 200) break;
  }
  return ticks;
}
