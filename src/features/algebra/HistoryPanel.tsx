import { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { OPERATION_LABELS } from '@/algebra';
import type { HistoryEntry } from './algebraHistory';
import type { HistoryStatus } from './useAlgebraWorkspace';

interface HistoryPanelProps {
  entries: HistoryEntry[];
  status: HistoryStatus;
  notice: string | null;
  onRecall: (entry: HistoryEntry) => void;
  onClear: () => void;
  onRetry: () => void;
}

function formatTime(value: string): string {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function HistoryPanel({ entries, status, notice, onRecall, onClear, onRetry }: HistoryPanelProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="glass flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-slate-100">Solution history</h2>
        {entries.length > 0 && (
          confirming ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  onClear();
                }}
                className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/30"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:text-slate-200"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )
        )}
      </div>

      {notice && <p role="status" className="text-sm text-amber-200">{notice}</p>}

      {status === 'loading' && <p className="text-sm text-slate-400">Loading your history...</p>}

      {status === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-rose-200">Your history could not be loaded.</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && entries.length === 0 && (
        <p className="text-sm leading-relaxed text-slate-400">Calculations you run will be saved here so you can revisit them.</p>
      )}

      {status === 'ready' && entries.length > 0 && (
        <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => onRecall(entry)}
                className="flex w-full flex-col gap-1 rounded-xl border border-white/10 bg-cosmic-900/60 px-4 py-3 text-left transition duration-200 hover:border-electric-400/40 hover:bg-cosmic-900"
              >
                <span className="flex items-center justify-between gap-3 text-xs text-slate-400">
                  <span>{OPERATION_LABELS[entry.operation]}</span>
                  <span>{formatTime(entry.createdAt)}</span>
                </span>
                <span className="truncate font-math text-base text-slate-100">{entry.input}</span>
                <span className="truncate text-sm text-slate-400">{entry.result.lines[0]?.value ?? entry.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
