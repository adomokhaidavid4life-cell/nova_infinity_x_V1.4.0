import { useEffect, useMemo, useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from 'react';
import { formatApprox } from '@/calculus/format';
import { sampleFunction } from '@/graphing/sampling';
import { gridTicks, panBy, toScreen, toWorld, zoomAbout, type Viewport } from '@/graphing/viewport';
import type { CursorPosition, PlotFunction } from './useGraphingWorkspace';

const ZOOM_STEP = 1.15;

interface GraphCanvasProps {
  functions: PlotFunction[];
  view: Viewport;
  onViewChange: Dispatch<SetStateAction<Viewport>>;
  showGrid: boolean;
  cursor: CursorPosition | null;
  onCursorChange: (cursor: CursorPosition | null) => void;
  width: number;
  height: number;
}

export function GraphCanvas({
  functions,
  view,
  onViewChange,
  showGrid,
  cursor,
  onCursorChange,
  width,
  height,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; start: Viewport } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || width === 0) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      onViewChange((current) => {
        const anchor = toWorld(current, rect.width, rect.height, px, py);
        return zoomAbout(current, factor, anchor.x, anchor.y);
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [width, onViewChange]);

  const paths = useMemo(() => {
    const samples = Math.min(1600, Math.max(400, Math.round(width * 1.5)));
    return functions.filter((item) => item.visible).map((item) => {
      const segments = sampleFunction(item.compiled.evaluate, view.xMin, view.xMax, view.yMin, view.yMax, samples);
      const d = segments
        .map((segment) =>
          segment
            .map((point, index) => {
              const { px, py } = toScreen(view, width, height, point.x, point.y);
              return `${index === 0 ? 'M' : 'L'}${px.toFixed(2)} ${py.toFixed(2)}`;
            })
            .join(' '),
        )
        .join(' ');
      return { id: item.id, color: item.color, d };
    });
  }, [functions, view, width, height]);

  const xTicks = useMemo(() => gridTicks(view.xMin, view.xMax), [view.xMin, view.xMax]);
  const yTicks = useMemo(() => gridTicks(view.yMin, view.yMax), [view.yMin, view.yMax]);

  const axisX = toScreen(view, width, height, 0, 0).px;
  const axisY = toScreen(view, width, height, 0, 0).py;
  const showYAxis = axisX >= 0 && axisX <= width;
  const showXAxis = axisY >= 0 && axisY <= height;

  const pointerPosition = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { px: event.clientX - rect.left, py: event.clientY - rect.top };
  };

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const { px, py } = pointerPosition(event);
    dragRef.current = { startX: px, startY: py, start: view };
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const { px, py } = pointerPosition(event);
    const world = toWorld(view, width, height, px, py);
    onCursorChange({ x: world.x, y: world.y });
    const drag = dragRef.current;
    if (!drag) return;
    const dx = -((px - drag.startX) / width) * (drag.start.xMax - drag.start.xMin);
    const dy = ((py - drag.startY) / height) * (drag.start.yMax - drag.start.yMin);
    onViewChange(panBy(drag.start, dx, dy));
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const cursorScreen = cursor ? toScreen(view, width, height, cursor.x, cursor.y) : null;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-cosmic-950 shadow-2xl shadow-black/50" style={{ height }}>
      {width > 0 && (
        <svg
          ref={svgRef}
          width={width}
          height={height}
          role="img"
          aria-label="Graph of the plotted functions"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={() => {
            if (!dragRef.current) onCursorChange(null);
          }}
          className={`block touch-none select-none ${dragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
        >
          <defs>
            <radialGradient id="plot-glow" cx="50%" cy="0%" r="90%">
              <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={width} height={height} fill="url(#plot-glow)" />

          {showGrid && (
            <g stroke="#94a3b8" strokeOpacity="0.12" strokeWidth="1">
              {xTicks.map((tick) => (
                <line key={`gx-${tick}`} x1={toScreen(view, width, height, tick, 0).px} x2={toScreen(view, width, height, tick, 0).px} y1={0} y2={height} />
              ))}
              {yTicks.map((tick) => (
                <line key={`gy-${tick}`} x1={0} x2={width} y1={toScreen(view, width, height, 0, tick).py} y2={toScreen(view, width, height, 0, tick).py} />
              ))}
            </g>
          )}

          <g stroke="#e2e8f0" strokeOpacity="0.55" strokeWidth="1.25">
            {showYAxis && <line x1={axisX} x2={axisX} y1={0} y2={height} />}
            {showXAxis && <line x1={0} x2={width} y1={axisY} y2={axisY} />}
          </g>

          <g fill="#94a3b8" fontSize="11" fontFamily="ui-monospace, monospace">
            {xTicks.map((tick) => {
              const px = toScreen(view, width, height, tick, 0).px;
              const py = Math.min(height - 6, Math.max(14, showXAxis ? axisY + 14 : height - 6));
              return tick === 0 ? null : (
                <text key={`tx-${tick}`} x={px} y={py} textAnchor="middle">
                  {formatApprox(tick)}
                </text>
              );
            })}
            {yTicks.map((tick) => {
              const py = toScreen(view, width, height, 0, tick).py;
              const px = Math.min(width - 36, Math.max(4, showYAxis ? axisX + 6 : 4));
              return tick === 0 ? null : (
                <text key={`ty-${tick}`} x={px} y={py - 4}>
                  {formatApprox(tick)}
                </text>
              );
            })}
          </g>

          {paths.map((path) => (
            <path key={path.id} d={path.d} fill="none" stroke={path.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          ))}

          {cursorScreen && (
            <g stroke="#f8fafc" strokeOpacity="0.35" strokeDasharray="4 4" pointerEvents="none">
              <line x1={cursorScreen.px} x2={cursorScreen.px} y1={0} y2={height} />
              <line x1={0} x2={width} y1={cursorScreen.py} y2={cursorScreen.py} />
            </g>
          )}
        </svg>
      )}

      {cursor && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-white/10 bg-cosmic-950/85 px-3 py-2 font-math text-sm text-slate-100 backdrop-blur">
          x = {formatApprox(Number(cursor.x.toPrecision(4)))} &nbsp; y = {formatApprox(Number(cursor.y.toPrecision(4)))}
        </div>
      )}
    </div>
  );
}
