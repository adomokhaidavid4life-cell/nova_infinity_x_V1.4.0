import { ExpressionEditor } from './ExpressionEditor';
import { HistoryPanel } from './HistoryPanel';
import { OperationPicker } from './OperationPicker';
import { ResultPanel } from './ResultPanel';
import { useAlgebraWorkspace } from './useAlgebraWorkspace';

export function AlgebraWorkspace() {
  const algebra = useAlgebraWorkspace();

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-5xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 02</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Algebra</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Simplify, factor, divide, substitute and solve. Answers are exact wherever possible, and any decimal is labelled as an approximation.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <OperationPicker operation={algebra.operation} onChange={algebra.setOperation} />
          <ExpressionEditor
            operation={algebra.operation}
            input={algebra.input}
            substitutions={algebra.substitutions}
            onInputChange={algebra.setInput}
            onSubstitutionsChange={algebra.setSubstitutions}
            onRun={() => void algebra.run()}
          />
        </div>

        <div className="flex flex-col gap-6">
          <ResultPanel result={algebra.result} error={algebra.error} />
          <HistoryPanel
            entries={algebra.history}
            status={algebra.historyStatus}
            notice={algebra.historyNotice}
            onRecall={algebra.recall}
            onClear={() => void algebra.clearHistory()}
            onRetry={() => void algebra.retryHistory()}
          />
        </div>
      </div>
    </section>
  );
}
