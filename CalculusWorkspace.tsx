import { CalculusHistoryPanel } from './CalculusHistoryPanel';
import { CalculusInputs } from './CalculusInputs';
import { CalculusResultPanel } from './CalculusResultPanel';
import { CalculusTabs } from './CalculusTabs';
import { useCalculusWorkspace } from './useCalculusWorkspace';

export function CalculusWorkspace() {
  const calculus = useCalculusWorkspace();

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-5xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 03</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Calculus</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Derivatives, integrals, limits and the shape of a function. Exact answers are shown wherever they exist, and every numerical result is labelled with its precision.
        </p>
      </header>

      <CalculusTabs active={calculus.tab} onChange={calculus.setTab} />

      <div id="calculus-panel" role="tabpanel" aria-labelledby={`calculus-tab-${calculus.tab}`} className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <CalculusInputs
          tab={calculus.tab}
          operation={calculus.operation}
          values={calculus.values}
          onOperationChange={calculus.setOperation}
          onValueChange={calculus.setValue}
          onExample={calculus.applyExample}
          onRun={() => void calculus.run()}
        />

        <div className="flex flex-col gap-6">
          <CalculusResultPanel output={calculus.output} error={calculus.error} />
          <CalculusHistoryPanel
            entries={calculus.history}
            status={calculus.historyStatus}
            notice={calculus.historyNotice}
            onRecall={calculus.recall}
            onClear={() => void calculus.clearHistory()}
            onRetry={() => void calculus.retryHistory()}
          />
        </div>
      </div>
    </section>
  );
}
