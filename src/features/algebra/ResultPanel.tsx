import { AlertTriangle } from 'lucide-react';
import type { ResultLine, ResultTone } from '@/algebra/result';

interface ResultPanelResult {
  title: string;
  lines: readonly ResultLine[];
  steps: readonly string[];
  notes: readonly string[];
}

const TONE_BADGE: Record<ResultTone, { label: string; className: string }> = {
  exact: { label: 'Exact', className: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300' },
  approx: { label: 'Approximate', className: 'border-amber-400/30 bg-amber-500/10 text-amber-200' },
  info: { label: 'Info', className: 'border-white/10 bg-white/5 text-slate-300' },
};

interface ResultPanelProps {
  result: ResultPanelResult | null;
  error: string | null;
}

export function ResultPanel({ result, error }: ResultPanelProps) {
  if (error) {
    return (
      <div role="alert" className="glass flex gap-3 border-rose-400/30 p-5 sm:p-6">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-rose-200">This could not be worked out</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">{error}</p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="glass p-5 text-sm leading-relaxed text-slate-400 sm:p-6">
        Your answer, steps and any domain notes will appear here.
      </div>
    );
  }

  return (
    <article className="glass animate-fade-up flex flex-col gap-5 p-5 sm:p-6">
      <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-gold-300">{result.title}</h2>

      <ul className="flex flex-col gap-3">
        {result.lines.map((line, index) => {
          const badge = TONE_BADGE[line.tone];
          return (
            <li
              key={`${line.label}-${index}`}
              className="flex flex-col gap-2 rounded-xl border border-white/10 bg-cosmic-900/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-xs uppercase tracking-wider text-slate-400">{line.label}</span>
                <span className="break-words font-math text-xl text-slate-50">{line.value}</span>
              </div>
              <span className={`w-fit shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${badge.className}`}>
                {badge.label}
              </span>
            </li>
          );
        })}
      </ul>

      {result.steps.length > 0 && (
        <section>
          <h3 className="text-sm font-medium text-slate-100">Steps</h3>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-300 marker:text-electric-400">
            {result.steps.map((step, index) => (
              <li key={`${index}-${step}`}>{step}</li>
            ))}
          </ol>
        </section>
      )}

      {result.notes.length > 0 && (
        <section className="rounded-xl border border-gold-400/20 bg-gold-500/5 p-4">
          <h3 className="text-sm font-medium text-gold-300">Domain and checks</h3>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-300">
            {result.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
