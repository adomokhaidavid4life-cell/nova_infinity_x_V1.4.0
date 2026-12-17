import { useId } from 'react';
import { gridTicks } from '@/graphing/viewport';
import { formatTick } from '@/plot/format';
import type { PlotLayer, PlotPoint, PlotSpec } from '@/plot/types';

const WIDTH = 440;
const HEIGHT = 300;
const MARGIN = { left: 54, right: 14, top: 12, bottom: 40 };
const INNER_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
const INNER_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;

const coordinate = (value: number): string => value.toFixed(2);

interface PlotSvgProps {
  spec: PlotSpec;
}

/** A small, dependency-free SVG plot: grid, axes, tick labels and the layers of a PlotSpec. */
export function PlotSvg({ spec }: PlotSvgProps) {
  const clipId = `plot-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const xMin = spec.xMin;
  const xMax = spec.xMax > spec.xMin ? spec.xMax : spec.xMin + 1;
  const yMin = spec.yMin;
  const yMax = spec.yMax > spec.yMin ? spec.yMax : spec.yMin + 1;

  const px = (x: number) => MARGIN.left + ((x - xMin) / (xMax - xMin)) * INNER_WIDTH;
  const py = (y: number) => MARGIN.top + ((yMax - y) / (yMax - yMin)) * INNER_HEIGHT;
  const finite = (point: PlotPoint) => Number.isFinite(point.x) && Number.isFinite(point.y);
  const pathOf = (points: readonly PlotPoint[]) =>
    points
      .filter(finite)
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${coordinate(px(point.x))} ${coordinate(py(point.y))}`)
      .join(' ');

  const xTicks = gridTicks(xMin, xMax, 7);
  const yTicks = gridTicks(yMin, yMax, 5);
  const axisX = yMin <= 0 && yMax >= 0 ? py(0) : null;
  const axisY = xMin <= 0 && xMax >= 0 ? px(0) : null;
  const left = MARGIN.left;
  const right = WIDTH - MARGIN.right;
  const top = MARGIN.top;
  const bottom = HEIGHT - MARGIN.bottom;

  const renderLayer = (layer: PlotLayer, index: number) => {
    switch (layer.kind) {
      case 'line':
        return layer.segments.map((segment, segmentIndex) => {
          const d = pathOf(segment);
          return d.includes('L') ? (
            <path
              key={`${index}-${segmentIndex}`}
              d={d}
              fill="none"
              stroke={layer.color}
              strokeWidth={layer.width ?? 2}
              strokeDasharray={layer.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null;
        });
      case 'fill': {
        const d = pathOf(layer.points);
        return d.includes('L') ? <path key={index} d={`${d} Z`} fill={layer.color} fillOpacity={layer.opacity} stroke="none" /> : null;
      }
      case 'points':
        return layer.points.filter(finite).map((point, pointIndex) => (
          <circle key={`${index}-${pointIndex}`} cx={coordinate(px(point.x))} cy={coordinate(py(point.y))} r={layer.radius ?? 3} fill={layer.color} stroke="#05060f" strokeWidth={1} />
        ));
      case 'vline':
        return <line key={index} x1={px(layer.x)} x2={px(layer.x)} y1={top} y2={bottom} stroke={layer.color} strokeWidth={1.25} strokeDasharray={layer.dash} />;
      case 'hline':
        return <line key={index} x1={left} x2={right} y1={py(layer.y)} y2={py(layer.y)} stroke={layer.color} strokeWidth={1.25} strokeDasharray={layer.dash} />;
    }
  };

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-xs font-medium uppercase tracking-[0.2em] text-gold-300">{spec.title}</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${spec.title}. ${spec.legend.map((item) => item.label).join(', ')}`} className="h-auto w-full rounded-xl border border-white/10 bg-cosmic-900/60">
        <defs>
          <clipPath id={clipId}>
            <rect x={left} y={top} width={INNER_WIDTH} height={INNER_HEIGHT} />
          </clipPath>
        </defs>

        {xTicks.map((tick) => (
          <g key={`x-${tick}`}>
            <line x1={px(tick)} x2={px(tick)} y1={top} y2={bottom} stroke="rgba(255,255,255,0.06)" />
            <text x={px(tick)} y={bottom + 16} textAnchor="middle" fontSize={12} fill="#94a3b8">
              {formatTick(tick)}
            </text>
          </g>
        ))}
        {yTicks.map((tick) => (
          <g key={`y-${tick}`}>
            <line x1={left} x2={right} y1={py(tick)} y2={py(tick)} stroke="rgba(255,255,255,0.06)" />
            <text x={left - 8} y={py(tick) + 4} textAnchor="end" fontSize={12} fill="#94a3b8">
              {formatTick(tick)}
            </text>
          </g>
        ))}

        <rect x={left} y={top} width={INNER_WIDTH} height={INNER_HEIGHT} fill="none" stroke="rgba(255,255,255,0.12)" />
        {axisX !== null && <line x1={left} x2={right} y1={axisX} y2={axisX} stroke="rgba(255,255,255,0.4)" />}
        {axisY !== null && <line x1={axisY} x2={axisY} y1={top} y2={bottom} stroke="rgba(255,255,255,0.4)" />}

        <g clipPath={`url(#${clipId})`}>{spec.layers.map(renderLayer)}</g>

        <text x={left + INNER_WIDTH / 2} y={HEIGHT - 5} textAnchor="middle" fontSize={13} fill="#cbd5e1">
          {spec.xLabel}
        </text>
        <text x={12} y={top + INNER_HEIGHT / 2} textAnchor="middle" fontSize={13} fill="#cbd5e1" transform={`rotate(-90 12 ${top + INNER_HEIGHT / 2})`}>
          {spec.yLabel}
        </text>
      </svg>
      {spec.legend.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
          {spec.legend.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
