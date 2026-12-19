import { AlertTriangle, ChevronDown } from 'lucide-react';
import type { ResultTone } from '@/algebra/result';
import type { CalculusOutput } from './calculusConfig';

const TONE_BADGE: Record<ResultTone, { label: string; className: string }> = {
  exact: { label: 'Exact', className: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300' },
  approx: { label: 'Numerical, with precision shown', className: 'border-amber-400/30 bg-amber-500/10 text-amber-200' },
  info: { label: 'Info', className: 'border-white/10 bg-white/5 text-slate-300' },
};

interface CalculusResultPanelProps {
  output: CalculusOutput | null;
  error: string | null;
}

export function CalculusResultPanel({ output, error }: CalculusResultPanelProps) {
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

  if (!output) {
    return (
      <div className="glass p-5 text-sm leading-relaxed text-slate-400 sm:p-6">
        Your result, steps and any caveats will appear here.
      </div>
    );
  }

  return (
    <article className="glass animate-fade-up flex flex-col gap-5 p-5 sm:p-6">
      <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-gold-300">{output.title}</h2>

      <ul className="flex flex-col gap-3">
        {output.lines.map((line, index) => {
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

      {output.steps.length > 0 && (
        <details className="group rounded-xl border border-white/10 bg-white/[0.02] open:bg-white/[0.04]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-slate-100 transition hover:text-electric-200">
            Show the working ({output.steps.length} {output.steps.length === 1 ? 'step' : 'steps'})
            <ChevronDown className="h-4 w-4 shrink-0 transition duration-200 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="list-decimal space-y-2 px-4 pb-4 pl-9 text-sm leading-relaxed text-slate-300 marker:text-electric-400">
            {output.steps.map((step, index) => (
              <li key={`${index}-${step}`}>{step}</li>
            ))}
          </ol>
        </details>
      )}

      {output.notes.length > 0 && (
        <section className="rounded-xl border border-gold-400/20 bg-gold-500/5 p-4">
          <h3 className="text-sm font-medium text-gold-300">Precision and caveats</h3>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-300">
            {output.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
