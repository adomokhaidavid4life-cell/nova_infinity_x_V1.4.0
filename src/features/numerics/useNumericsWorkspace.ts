import { useCallback, useState } from 'react';
import { CalculusError } from '@/calculus/errors';
import { NumericsError, runNumerics, type NumericsInputs, type NumericsOperation, type NumericsResult } from '@/numerics';
import { DEFAULT_INPUTS, DEFAULT_OPERATION, type NumericsExample } from './numericsConfig';

const GENERIC_ERROR = 'Something went wrong while working this out. Check the inputs and try again.';

interface Outcome {
  readonly result: NumericsResult | null;
  readonly error: string | null;
}

function attempt(operation: NumericsOperation, inputs: NumericsInputs): Outcome {
  try {
    return { result: runNumerics(operation, inputs), error: null };
  } catch (caught) {
    const known = caught instanceof NumericsError || caught instanceof CalculusError;
    return { result: null, error: known ? caught.message : GENERIC_ERROR };
  }
}

export function useNumericsWorkspace() {
  const [operation, setOperationState] = useState<NumericsOperation>(DEFAULT_OPERATION);
  const [inputs, setInputs] = useState<NumericsInputs>(DEFAULT_INPUTS);
  // Open on a worked example so the workspace shows what it does straight away.
  const [outcome, setOutcome] = useState<Outcome>(() => attempt(DEFAULT_OPERATION, DEFAULT_INPUTS));

  const run = useCallback(() => setOutcome(attempt(operation, inputs)), [operation, inputs]);

  const setOperation = useCallback(
    (next: NumericsOperation) => {
      setOperationState(next);
      setOutcome(attempt(next, inputs));
    },
    [inputs]
  );

  const updateInput = useCallback(<K extends keyof NumericsInputs>(key: K, value: NumericsInputs[K]) => {
    setInputs((previous) => ({ ...previous, [key]: value }));
  }, []);

  const applyExample = useCallback(
    (example: NumericsExample) => {
      const next = { ...inputs, ...example.values };
      setInputs(next);
      setOutcome(attempt(operation, next));
    },
    [inputs, operation]
  );

  return { operation, setOperation, inputs, updateInput, applyExample, run, result: outcome.result, error: outcome.error };
}
