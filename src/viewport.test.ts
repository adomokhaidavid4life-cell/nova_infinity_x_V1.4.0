import { describe, expect, it } from 'vitest';
import { equalScaleViewport, gridTicks, niceStep, panBy, toScreen, toWorld, zoomAbout, type Viewport } from './viewport';

const VIEW: Viewport = { xMin: -10, xMax: 10, yMin: -5, yMax: 5 };

describe('viewport transforms', () => {
  it('maps the corners of the view to the corners of the canvas with y pointing up', () => {
    expect(toScreen(VIEW, 400, 200, -10, 5)).toEqual({ px: 0, py: 0 });
    expect(toScreen(VIEW, 400, 200, 10, -5)).toEqual({ px: 400, py: 200 });
  });

  it('round-trips between world and screen coordinates', () => {
    const screen = toScreen(VIEW, 640, 480, 3.25, -1.5);
    const world = toWorld(VIEW, 640, 480, screen.px, screen.py);
    expect(world.x).toBeCloseTo(3.25, 10);
    expect(world.y).toBeCloseTo(-1.5, 10);
  });

  it('keeps the anchor point fixed when zooming in and out', () => {
    const anchor = { x: 2, y: 1 };
    const zoomed = zoomAbout(VIEW, 2, anchor.x, anchor.y);
    expect(zoomed.xMax - zoomed.xMin).toBeCloseTo(10, 10);
    expect(zoomed.yMax - zoomed.yMin).toBeCloseTo(5, 10);
    const back = zoomAbout(zoomed, 0.5, anchor.x, anchor.y);
    expect(back.xMin).toBeCloseTo(VIEW.xMin, 9);
    expect(back.xMax).toBeCloseTo(VIEW.xMax, 9);
    expect(back.yMin).toBeCloseTo(VIEW.yMin, 9);
  });

  it('keeps the anchor at the same fraction of the view when zooming', () => {
    const zoomed = zoomAbout(VIEW, 4, 5, 0);
    const fraction = (5 - zoomed.xMin) / (zoomed.xMax - zoomed.xMin);
    expect(fraction).toBeCloseTo((5 - VIEW.xMin) / (VIEW.xMax - VIEW.xMin), 10);
  });

  it('clamps zoom so the span never collapses to zero', () => {
    let view = VIEW;
    for (let step = 0; step < 400; step += 1) view = zoomAbout(view, 10, 0, 0);
    expect(view.xMax - view.xMin).toBeGreaterThan(0);
    expect(Number.isFinite(view.xMax - view.xMin)).toBe(true);
  });

  it('pans by the given world distance', () => {
    expect(panBy(VIEW, 2, -1)).toEqual({ xMin: -8, xMax: 12, yMin: -6, yMax: 4 });
  });

  it('builds a view with equal scale for unit squares', () => {
    const view = equalScaleViewport(800, 400, 0, 0, 20);
    const xPerPixel = (view.xMax - view.xMin) / 800;
    const yPerPixel = (view.yMax - view.yMin) / 400;
    expect(xPerPixel).toBeCloseTo(yPerPixel, 10);
  });
});

describe('grid ticks', () => {
  it('chooses 1, 2, 5 or 10 multiples', () => {
    expect(niceStep(20)).toBe(5);
    expect(niceStep(1)).toBe(0.2);
    expect(niceStep(0.3)).toBe(0.05);
  });

  it('lists ticks inside the range with no floating point noise', () => {
    expect(gridTicks(-1, 1, 4)).toEqual([-1, -0.5, 0, 0.5, 1]);
  });

  it('keeps ticks inside the range for an offset range', () => {
    const ticks = gridTicks(0.3, 4.7);
    expect(ticks.every((tick) => tick >= 0.3 && tick <= 4.7)).toBe(true);
  });
});
