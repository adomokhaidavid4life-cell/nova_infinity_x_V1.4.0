import { useRef, type PointerEvent } from 'react';
import type { Complex, PlanePoint } from '@/complex';

const SIZE = 400;
const HALF = SIZE / 2;

const ROLE_STYLE: Record<PlanePoint['role'], string> = {
  input: 'fill-electric-400 stroke-electric-200',
  result: 'fill-emerald-400 stroke-emerald-200',
  extra: 'fill-slate-300 stroke-slate-100',
};

const W_STYLE = 'fill-gold-300 stroke-gold-200';

interface ArgandPlaneProps {
  z: Complex | null;
  w: Complex | null;
  extras: readonly PlanePoint[];
  onMoveZ: (re: number, im: number) => void;
}

function tickStep(range: number): number {
  if (range <= 4) return 1;
  if (range <= 10) return 2;
  if (range <= 25) return 5;
  return 10;
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

export function ArgandPlane({ z, w, extras, onMoveZ }: ArgandPlaneProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const plotted: Complex[] = [z, w, ...extras].filter((point): point is Complex => point !== null);
  const extent = Math.max(2, ...plotted.map((point) => Math.max(Math.abs(point.re), Math.abs(point.im)))) * 1.2;
  const range = Math.ceil(extent);
  const step = tickStep(range);
  const ticks: number[] = [];
  for (let value = step; value <= range; value += step) ticks.push(value);

  const toX = (x: number) => HALF + (x * HALF) / range;
  const toY = (y: number) => HALF - (y * HALF) / range;

  const emitFromPointer = (event: PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((event.clientX - rect.left) / rect.width) * 2 * range - range;
    const y = range - ((event.clientY - rect.top) / rect.height) * 2 * range;
    onMoveZ(roundToTenth(x), roundToTenth(y));
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    emitFromPointer(event);
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (dragging.current) emitFromPointer(event);
  };

  const stopDragging = () => {
    dragging.current = false;
  };

  const arc = z && Math.hypot(z.re, z.im) > 0 ? buildArgumentArc(z, range, toX, toY) : null;
  const modulusRadius = z ? Math.hypot(z.re, z.im) * (HALF / range) : 0;
  const pointsToDraw: { key: string; label: string; point: Complex; style: string; line: string }[] = [
    ...(z ? [{ key: 'z', label: 'z', point: z, style: ROLE_STYLE.input, line: 'stroke-electric-400/70' }] : []),
    ...(w ? [{ key: 'w', label: 'w', point: w, style: W_STYLE, line: 'stroke-gold-300/70' }] : []),
    ...extras.map((extra, index) => ({
      key: `extra-${index}`,
      label: extra.label,
      point: { re: extra.re, im: extra.im },
      style: ROLE_STYLE[extra.role],
      line: extra.role === 'result' ? 'stroke-emerald-400/70' : 'stroke-slate-300/50',
    })),
  ];

  return (
    <figure className="flex flex-col gap-4">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label="Argand diagram. Click or drag inside to move the point z."
        className="aspect-square w-full touch-none cursor-crosshair select-none rounded-2xl border border-white/10 bg-cosmic-900/80"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
      >
        {ticks.flatMap((tick) => [
          <line key={`gx${tick}`} x1={toX(tick)} x2={toX(tick)} y1={0} y2={SIZE} className="stroke-slate-400/15" strokeWidth={1} />,
          <line key={`gx-${tick}`} x1={toX(-tick)} x2={toX(-tick)} y1={0} y2={SIZE} className="stroke-slate-400/15" strokeWidth={1} />,
          <line key={`gy${tick}`} y1={toY(tick)} y2={toY(tick)} x1={0} x2={SIZE} className="stroke-slate-400/15" strokeWidth={1} />,
          <line key={`gy-${tick}`} y1={toY(-tick)} y2={toY(-tick)} x1={0} x2={SIZE} className="stroke-slate-400/15" strokeWidth={1} />,
          <text key={`tx${tick}`} x={toX(tick)} y={HALF + 14} textAnchor="middle" className="fill-slate-400 text-[10px]">
            {tick}
          </text>,
          <text key={`tx-${tick}`} x={toX(-tick)} y={HALF + 14} textAnchor="middle" className="fill-slate-400 text-[10px]">
            {-tick}
          </text>,
          <text key={`ty${tick}`} x={HALF + 6} y={toY(tick) + 4} className="fill-slate-400 text-[10px]">
            {tick}
          </text>,
          <text key={`ty-${tick}`} x={HALF + 6} y={toY(-tick) + 4} className="fill-slate-400 text-[10px]">
            {-tick}
          </text>,
        ])}

        <line x1={0} x2={SIZE} y1={HALF} y2={HALF} className="stroke-slate-300/60" strokeWidth={1.2} />
        <line x1={HALF} x2={HALF} y1={0} y2={SIZE} className="stroke-slate-300/60" strokeWidth={1.2} />
        <text x={SIZE - 18} y={HALF - 8} className="fill-slate-200 text-[12px] font-medium">Re</text>
        <text x={HALF + 8} y={16} className="fill-slate-200 text-[12px] font-medium">Im</text>

        {z && modulusRadius > 0 && (
          <circle cx={HALF} cy={HALF} r={modulusRadius} fill="none" strokeDasharray="4 6" className="stroke-electric-300/40" strokeWidth={1} />
        )}
        {arc && <path d={arc} fill="none" className="stroke-gold-300" strokeWidth={1.5} />}

        {pointsToDraw.map(({ key, label, point, style, line }) => (
          <g key={key}>
            <line x1={HALF} y1={HALF} x2={toX(point.re)} y2={toY(point.im)} className={line} strokeWidth={2} />
            <circle cx={toX(point.re)} cy={toY(point.im)} r={6} className={style} strokeWidth={1.5} />
            <text x={toX(point.re) + 10} y={toY(point.im) - 10} className="fill-slate-100 text-[12px] font-medium">
              {label}
            </text>
          </g>
        ))}
        <circle cx={HALF} cy={HALF} r={3} className="fill-slate-200" />
      </svg>

      <figcaption className="flex flex-wrap gap-2 text-xs text-slate-400">
        <span className="rounded-full border border-electric-400/30 bg-electric-500/10 px-3 py-1 text-electric-200">z: drag or click to move</span>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">w</span>
        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-emerald-200">Results</span>
        <span className="rounded-full border border-gold-400/30 bg-gold-500/10 px-3 py-1 text-gold-200">Argument arc</span>
      </figcaption>
    </figure>
  );
}

function buildArgumentArc(
  z: Complex,
  range: number,
  toX: (x: number) => number,
  toY: (y: number) => number
): string {
  const theta = Math.atan2(z.im, z.re);
  const modulus = Math.hypot(z.re, z.im);
  const radius = Math.min(modulus, range * 0.3);
  const start = { x: toX(radius), y: toY(0) };
  const end = { x: toX(radius * Math.cos(theta)), y: toY(radius * Math.sin(theta)) };
  const pixelRadius = (radius * HALF) / range;
  const sweep = theta >= 0 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${pixelRadius} ${pixelRadius} 0 0 ${sweep} ${end.x} ${end.y}`;
}
