import { OperationGroups } from '@/components/ui/OperationGroups';
import { ResultVisuals } from '@/components/ui/ResultVisuals';
import { ResultPanel } from '@/features/algebra/ResultPanel';
import { NUMERICS_LABELS } from '@/numerics';
import { OPERATION_GROUPS, OPERATION_HINTS } from './numericsConfig';
import { NumericsInputsPanel } from './NumericsInputs';
import { useNumericsWorkspace } from './useNumericsWorkspace';

export function NumericsWorkspace() {
  const numerics = useNumericsWorkspace();
  const { result } = numerics;

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-5xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 07</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Numerical Methods</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Find roots and integrals numerically, and see how fast each method converges. Every answer comes with an error estimate, and integrals are checked against the exact value when the symbolic engine can find it.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6 lg:sticky lg:top-6">
          <OperationGroups groups={OPERATION_GROUPS} labels={NUMERICS_LABELS} hints={OPERATION_HINTS} operation={numerics.operation} onChange={numerics.setOperation} />
          <NumericsInputsPanel operation={numerics.operation} inputs={numerics.inputs} onChange={numerics.updateInput} onExample={numerics.applyExample} onRun={numerics.run} />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {result && <ResultVisuals plots={result.plots.slice(0, 1)} table={null} />}
          <ResultPanel result={result} error={numerics.error} />
          {result && <ResultVisuals plots={result.plots.slice(1)} table={result.table} />}
        </div>
      </div>
    </section>
  );
}
