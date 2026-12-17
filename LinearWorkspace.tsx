import { ResultPanel } from '@/features/algebra/ResultPanel';
import { LinearInputsPanel } from './LinearInputsPanel';
import { LinearOperationPicker } from './LinearOperationPicker';
import { MatrixBlocks } from './MatrixBlocks';
import { VectorPlot } from './VectorPlot';
import { useLinearWorkspace } from './useLinearWorkspace';

export function LinearWorkspace() {
  const linear = useLinearWorkspace();
  const { operation, inputs, result, error } = linear;

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-5xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 07</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Matrices &amp; Vectors</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Exact arithmetic on matrices and vectors, with each step shown. Decimals appear only where an answer is irrational, and are labelled as approximations.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <LinearOperationPicker operation={operation} onChange={linear.setOperation} />
          <LinearInputsPanel
            operation={operation}
            inputs={inputs}
            onCell={linear.updateCell}
            onEntry={linear.updateEntry}
            onScalar={linear.updateScalar}
            onResizeMatrix={linear.resizeMatrix}
            onResizeVectors={linear.resizeVectors}
            onRun={() => linear.run()}
          />
        </div>

        <div className="flex flex-col gap-6">
          <ResultPanel result={result} error={error} />
          {result && result.vectors.length > 0 && (
            <div className="glass animate-fade-up p-5 sm:p-6">
              <h2 className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-gold-300">Picture</h2>
              <VectorPlot vectors={result.vectors} />
            </div>
          )}
          {result && <MatrixBlocks blocks={result.blocks} />}
        </div>
      </div>
    </section>
  );
}
