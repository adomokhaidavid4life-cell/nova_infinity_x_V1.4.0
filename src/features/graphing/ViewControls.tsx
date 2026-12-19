import { useState } from 'react';
import { LayoutGrid, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { formatApprox } from '@/calculus/format';
import type { Viewport } from '@/graphing/viewport';
import { applyRangeDrafts, type RangeDrafts, type RangeKey } from './rangeDrafts';

const ZOOM_BUTTON_FACTOR = 1.25;
const RANGE_INPUT_CLASS =
  'w-full min-w-0 rounded-lg border border-white/10 bg-cosmic-900/80 px-3 py-2 font-math text-sm text-slate-50 transition focus:border-electric-400/60 focus:outline-none focus:ring-2 focus:ring-electric-500/30';

const RANGE_FIELDS: readonly { key: RangeKey; label: string }[] = [
  { key: 'xMin', label: 'x from' },
  { key: 'xMax', label: 'x to' },
  { key: 'yMin', label: 'y from' },
  { key: 'yMax', label: 'y to' },
];

interface ViewControlsProps {
  view: Viewport;
  onViewChange: (next: Viewport) => void;
  onZoom: (factor: number) => void;
  onReset: () => void;
  showGrid: boolean;
  onShowGridChange: (show: boolean) => void;
}

export function ViewControls({ view, onViewChange, onZoom, onReset, showGrid, onShowGridChange }: ViewControlsProps) {
  const [drafts, setDrafts] = useState<RangeDrafts>({});
  const [rangeError, setRangeError] = useState<string | null>(null);

  const commit = () => {
    if (Object.keys(drafts).length === 0) return;
    const result = applyRangeDrafts(view, drafts);
    if (!result.ok) {
      setRangeError(result.error);
      return;
    }
    setRangeError(null);
    setDrafts({});
    onViewChange(result.view);
  };

  const hasDrafts = Object.keys(drafts).length > 0;

  return (
    <section className="glass flex flex-col gap-4 p-4 sm:p-5" aria-label="View controls">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onZoom(ZOOM_BUTTON_FACTOR)}
          aria-label="Zoom in"
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-200 transition duration-200 hover:border-white/20 hover:bg-white/[0.06]"
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
          Zoom in
        </button>
        <button
          type="button"
          onClick={() => onZoom(1 / ZOOM_BUTTON_FACTOR)}
          aria-label="Zoom out"
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-200 transition duration-200 hover:border-white/20 hover:bg-white/[0.06]"
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
          Zoom out
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-200 transition duration-200 hover:border-white/20 hover:bg-white/[0.06]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset view
        </button>
        <button
          type="button"
          aria-pressed={showGrid}
          onClick={() => onShowGridChange(!showGrid)}
          className={`ml-auto inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition duration-200 ${
            showGrid
              ? 'border-electric-400/50 bg-electric-500/15 text-electric-200'
              : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20'
          }`}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          Grid
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {RANGE_FIELDS.map(({ key, label }) => (
          <label key={key} className="flex flex-col gap-1.5">
            <span className="text-xs font-medium uppercase tracking-[0.15em] text-slate-400">{label}</span>
            <input
              inputMode="decimal"
              value={drafts[key] ?? formatApprox(Number(view[key].toPrecision(6)))}
              onChange={(event) => setDrafts((current) => ({ ...current, [key]: event.target.value }))}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commit();
              }}
              className={RANGE_INPUT_CLASS}
            />
          </label>
        ))}
      </div>
      {hasDrafts && !rangeError && <p className="text-xs text-slate-400">Press Enter to apply the new range.</p>}
      {rangeError && (
        <p role="alert" className="text-sm text-rose-300">
          {rangeError}
        </p>
      )}
    </section>
  );
}
