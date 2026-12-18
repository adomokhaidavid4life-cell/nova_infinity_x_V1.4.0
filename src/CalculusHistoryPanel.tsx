import { getTab, type CalculusValues } from './calculusConfig';
import type { CalculusHistoryEntry } from './calculusHistory';
import type { HistoryStatus } from './useCalculusWorkspace';

const summarise = (values: CalculusValues): string =>
  [values.expr, values.lower && `from ${values.lower}`, values.upper && `to ${values.upper}`, values.point && `at ${values.point}`]
    .filter(Boolean)
    .join(' ');

interface CalculusHistoryPanelProps {
  entries: CalculusHistoryEntry[];
  status: HistoryStatus;
  notice: string | null;
  onRecall: (entry: CalculusHistoryEntry) => void;
  onClear: () => void;
  onRetry: () => void;
}

export function CalculusHistoryPanel({ entries, status, notice, onRecall, onClear, onRetry }: CalculusHistoryPanelProps) {
  return (
    <section className="glass flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Recent work</h2>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg px-2.5 py-1 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-200"
          >
            Clear
          </button>
        )}
      </div>

      {notice && <p className="text-xs text-amber-200">{notice}</p>}

      {status === 'loading' && <p className="text-sm text-slate-400">Loading saved calculations…</p>}

      {status === 'error' && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-slate-400">Saved calculations could not be loaded.</p>
          <button type="button" onClick={onRetry} className="text-sm text-electric-300 hover:text-electric-200">
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && entries.length === 0 && (
        <p className="text-sm text-slate-400">Calculations you run will be saved here for next time.</p>
      )}

      {status === 'ready' && entries.length > 0 && (
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => onRecall(entry)}
                className="flex w-full flex-col gap-1 rounded-xl border border-white/10 bg-cosmic-900/60 px-4 py-3 text-left transition duration-200 hover:border-electric-400/40"
              >
                <span className="text-xs uppercase tracking-wider text-gold-300">{getTab(entry.tab).label}</span>
                <span className="truncate font-math text-sm text-slate-100">{summarise(entry.values)}</span>
                <span className="truncate text-xs text-slate-500">{entry.output.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
