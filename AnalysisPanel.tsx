import { useMemo, useState } from 'react';
import { CalculusError } from '@/calculus/errors';
import { CalculusResultPanel } from '@/features/calculus/CalculusResultPanel';
import { EMPTY_VALUES, type CalculusOutput } from '@/features/calculus/calculusConfig';
import { runCalculus } from '@/features/calculus/calculusRunners';

const ANALYSIS_OPTIONS = [
  { id: 'shape', label: 'Critical points and shape' },
  { id: 'asymptotes', label: 'Asymptotes' },
] as const;

type AnalysisId = (typeof ANALYSIS_OPTIONS)[number]['id'];

const GENERIC_ANALYSIS_ERROR = 'The analysis could not be completed for this function.';

interface AnalysisResult {
  readonly output: CalculusOutput | null;
  readonly error: string | null;
}

function analyse(source: string, operation: AnalysisId): AnalysisResult {
  try {
    return { output: runCalculus('behaviour', operation, { ...EMPTY_VALUES, expr: source }), error: null };
  } catch (caught) {
    return { output: null, error: caught instanceof CalculusError ? caught.message : GENERIC_ANALYSIS_ERROR };
  }
}

interface AnalysisPanelProps {
  source: string | null;
  label: string | null;
}

export function AnalysisPanel({ source, label }: AnalysisPanelProps) {
  const [operation, setOperation] = useState<AnalysisId>('shape');

  const result = useMemo(
    () => (source === null ? null : analyse(source, operation)),
    [source, operation],
  );

  return (
    <section className="flex flex-col gap-4" aria-label="Analysis">
      <div className="flex flex-col gap-1">
        <h2 className="font-math text-lg text-slate-50">Analysis</h2>
        <p className="text-sm leading-relaxed text-slate-400">
          {label ? `Numerical findings for ${label}.` : 'Plot a function and select it to see its analysis.'}
        </p>
      </div>

      {source !== null && (
        <div role="radiogroup" aria-label="Analysis type" className="flex flex-wrap gap-2">
          {ANALYSIS_OPTIONS.map((item) => {
            const active = item.id === operation;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setOperation(item.id)}
                className={`rounded-lg border px-3 py-2 text-sm transition duration-200 ${
                  active
                    ? 'border-electric-400/60 bg-electric-500/15 text-electric-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {result && <CalculusResultPanel output={result.output} error={result.error} />}
    </section>
  );
}
