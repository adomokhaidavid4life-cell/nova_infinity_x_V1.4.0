import { OperationGroups } from '@/components/ui/OperationGroups';
import { ResultVisuals } from '@/components/ui/ResultVisuals';
import { ResultPanel } from '@/features/algebra/ResultPanel';
import { SERIES_LABELS } from '@/series';
import { OPERATION_GROUPS, OPERATION_HINTS } from './seriesConfig';
import { SeriesInputsPanel } from './SeriesInputs';
import { useSeriesWorkspace } from './useSeriesWorkspace';

export function SeriesWorkspace() {
  const series = useSeriesWorkspace();
  const { result } = series;

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-5xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 08</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Sequences & Series</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Find limits, decide convergence with the classical tests, and sum series to high precision. Each conclusion says whether it is exact or rests on numerical evidence, and a closed form is only offered as a numerical match.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6 lg:sticky lg:top-6">
          <OperationGroups groups={OPERATION_GROUPS} labels={SERIES_LABELS} hints={OPERATION_HINTS} operation={series.operation} onChange={series.setOperation} />
          <SeriesInputsPanel operation={series.operation} inputs={series.inputs} onChange={series.updateInput} onExample={series.applyExample} onRun={series.run} />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {result && <ResultVisuals plots={result.plots.slice(0, 1)} table={null} />}
          <ResultPanel result={result} error={series.error} />
          {result && <ResultVisuals plots={result.plots.slice(1)} table={result.table} />}
        </div>
      </div>
    </section>
  );
}
