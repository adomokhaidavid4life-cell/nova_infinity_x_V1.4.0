import { useState } from 'react';
import { formatNumber } from '@/math';
import type { HistoryEntry } from './calculatorState';

interface HistoryProps {
  entries: HistoryEntry[];
  onRecall: (expression: string) => void;
  onClear: () => void;
}

export function History({ entries, onRecall, onClear }: HistoryProps) {
  const [open, setOpen] = useState(false);

  return (
    <section aria-label="Calculation history" className="glass p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="rounded-full px-1 text-sm font-semibold text-slate-200 transition hover:text-electric-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-300"
        >
          History <span className="text-slate-400">({entries.length})</span>
        </button>
        {open && entries.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-full border border-white/10 px-3 py-1 text-xs font-medium text-slate-300 transition hover:border-danger-400/50 hover:text-danger-400"
          >
            Clear history
          </button>
        )}
      </div>

      {open && (
        <div className="mt-4">
          {entries.length === 0 ? (
            <p className="text-sm text-slate-400">Your calculations will appear here.</p>
          ) : (
            <>
              <p className="mb-3 text-xs text-slate-400">Tap an entry to load it into the expression and edit it.</p>
              <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onRecall(entry.expression)}
                      className="flex w-full flex-col items-end gap-0.5 rounded-xl border border-white/5 bg-white/[0.03] px-4 py-2.5 text-right transition hover:border-electric-400/40 hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-300"
                    >
                      <span className="max-w-full truncate font-math text-sm text-slate-300">{entry.expression}</span>
                      <span className="font-math text-lg text-gold-300">= {formatNumber(entry.value)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
