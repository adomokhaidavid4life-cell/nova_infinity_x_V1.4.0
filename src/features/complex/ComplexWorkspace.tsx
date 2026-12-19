import { useMemo } from 'react';
import { ResultPanel } from '@/features/algebra/ResultPanel';
import { ArgandPlane } from './ArgandPlane';
import { ComplexInputsPanel } from './ComplexInputs';
import { ComplexOperationPicker } from './ComplexOperationPicker';
import { PLANE_OPERATIONS } from './complexConfig';
import { parseOptionalComplex, useComplexWorkspace } from './useComplexWorkspace';

export function ComplexWorkspace() {
  const complex = useComplexWorkspace();
  const { inputs, operation, result } = complex;

  const planeZ = useMemo(() => parseOptionalComplex(inputs.z), [inputs.z]);
  const planeW = useMemo(
    () => (PLANE_OPERATIONS.includes(operation) ? parseOptionalComplex(inputs.w) : null),
    [inputs.w, operation]
  );
  const extras = useMemo(() => (result ? result.points.filter((point) => point.role !== 'input') : []), [result]);

  return (
    <section className="animate-fade-up mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-5xl">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-electric-300">Workspace 06</p>
        <h1 className="mt-2 font-math text-4xl text-slate-50">Complex Numbers</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Work with numbers a + bi on the Argand plane. Radians throughout. Results are exact when possible, and any decimal is labelled as an approximation.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <ComplexOperationPicker operation={operation} onChange={complex.setOperation} />
          <ComplexInputsPanel
            operation={operation}
            inputs={inputs}
            onChange={complex.updateInput}
            onDegreeChange={complex.setDegree}
            onRun={() => complex.run()}
          />
        </div>

        <div className="flex flex-col gap-6">
          <div className="glass p-4 sm:p-5">
            <ArgandPlane z={planeZ} w={planeW} extras={extras} onMoveZ={complex.dragZ} />
          </div>
          <ResultPanel result={result} error={complex.error} />
        </div>
      </div>
    </section>
  );
}
