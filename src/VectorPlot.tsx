import type { PlotVector } from '@/linear';

const COLORS = ['#38bdf8', '#fbbf24', '#34d399', '#f472b6'];
const SIZE = 320;
const CENTER = SIZE / 2;
const RADIUS = 120;
const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;

type Point = [number, number];

function project(components: readonly number[]): Point {
  if (components.length === 2) return [components[0], components[1]];
  const [x, y, z] = components;
  return [(x - y) * COS30, (x + y) * SIN30 + z];
}

function unitAxis(index: number, dimension: number): number[] {
  return Array.from({ length: dimension }, (_, i) => (i === index ? 1 : 0));
}

function formatNumber(value: number): string {
  return Number(value.toFixed(3)).toString();
}

interface VectorPlotProps {
  vectors: readonly PlotVector[];
}

export function VectorPlot({ vectors }: VectorPlotProps) {
  const dimension = vectors[0]?.components.length ?? 0;
  if (vectors.length === 0) return null;

  const supported = (dimension === 2 || dimension === 3) && vectors.every((vector) => vector.components.length === dimension);
  if (!supported) {
    return (
      <p className="text-sm leading-relaxed text-slate-400">
        Pictures are drawn for vectors with 2 or 3 components.
      </p>
    );
  }

  const tips = vectors.map((vector) => project(vector.components));
  const axes = Array.from({ length: dimension }, (_, i) => project(unitAxis(i, dimension)));
  const extent = Math.max(1, ...tips.flatMap(([x, y]) => [Math.abs(x), Math.abs(y)]), ...axes.flatMap(([x, y]) => [Math.abs(x), Math.abs(y)]));
  const scale = RADIUS / extent;
  const toScreen = ([x, y]: Point): Point => [CENTER + x * scale, CENTER - y * scale];
  const axisLabels = dimension === 3 ? ['x', 'y', 'z'] : ['x', 'y'];

  return (
    <div className="flex flex-col gap-4">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`${dimension}D plot of ${vectors.map((vector) => vector.label).join(', ')}`}
        className="mx-auto w-full max-w-sm"
      >
        <defs>
          {COLORS.map((color, i) => (
            <marker key={color} id={`linear-arrow-${i}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
            </marker>
          ))}
        </defs>

        {dimension === 2 && (
          <g stroke="rgba(148,163,184,0.25)" strokeWidth="1">
            <line x1={CENTER - RADIUS} y1={CENTER} x2={CENTER + RADIUS} y2={CENTER} />
            <line x1={CENTER} y1={CENTER - RADIUS} x2={CENTER} y2={CENTER + RADIUS} />
          </g>
        )}

        {axes.map((axis, i) => {
          const [ex, ey] = toScreen([axis[0] * extent, axis[1] * extent]);
          return (
            <g key={axisLabels[i]}>
              <line x1={CENTER} y1={CENTER} x2={ex} y2={ey} stroke="rgba(148,163,184,0.35)" strokeWidth="1" strokeDasharray="4 4" />
              <text x={ex} y={ey} fill="#94a3b8" fontSize="12" dx="4" dy="-4" className="font-math">
                {axisLabels[i]}
              </text>
            </g>
          );
        })}

        {vectors.map((vector, i) => {
          const [tx, ty] = toScreen(tips[i]);
          const color = COLORS[i % COLORS.length];
          return (
            <g key={`${vector.label}-${i}`}>
              <line x1={CENTER} y1={CENTER} x2={tx} y2={ty} stroke={color} strokeWidth="2.5" markerEnd={`url(#linear-arrow-${i % COLORS.length})`} />
              <text x={tx} y={ty} fill={color} fontSize="13" fontWeight="600" dx="6" dy="-6" className="font-math">
                {vector.label}
              </text>
            </g>
          );
        })}

        <circle cx={CENTER} cy={CENTER} r="3" fill="#e2e8f0" />
      </svg>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
        {vectors.map((vector, i) => (
          <li key={`${vector.label}-${i}`} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} aria-hidden="true" />
            <span className="font-math">
              {vector.label} = ({vector.components.map(formatNumber).join(', ')})
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
