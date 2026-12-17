import { useCallback, useState } from 'react';
import { CalculusError } from '@/calculus/errors';
import { runSeries, SeriesError, type SeriesInputs, type SeriesOperation, type SeriesResult } from '@/series';
import { DEFAULT_INPUTS, DEFAULT_OPERATION, type SeriesExample } from './seriesConfig';

const GENERIC_ERROR = 'Something went wrong while working this out. Check the inputs and try again.';

interface Outcome {
  readonly result: SeriesResult | null;
  readonly error: string | null;
}

function attempt(operation: SeriesOperation, inputs: SeriesInputs): Outcome {
  try {
    return { result: runSeries(operation, inputs), error: null };
  } catch (caught) {
    const known = caught instanceof SeriesError || caught instanceof CalculusError;
    return { result: null, error: known ? caught.message : GENERIC_ERROR };
  }
}

export function useSeriesWorkspace() {
  const [operation, setOperationState] = useState<SeriesOperation>(DEFAULT_OPERATION);
  const [inputs, setInputs] = useState<SeriesInputs>(DEFAULT_INPUTS);
  // Open on a worked example so the workspace shows what it does straight away.
  const [outcome, setOutcome] = useState<Outcome>(() => attempt(DEFAULT_OPERATION, DEFAULT_INPUTS));

  const run = useCallback(() => setOutcome(attempt(operation, inputs)), [operation, inputs]);

  const setOperation = useCallback(
    (next: SeriesOperation) => {
      setOperationState(next);
      setOutcome(attempt(next, inputs));
    },
    [inputs]
  );

  const updateInput = useCallback(<K extends keyof SeriesInputs>(key: K, value: SeriesInputs[K]) => {
    setInputs((previous) => ({ ...previous, [key]: value }));
  }, []);

  const applyExample = useCallback(
    (example: SeriesExample) => {
      const next = { ...inputs, ...example.values };
      setInputs(next);
      setOutcome(attempt(operation, next));
    },
    [inputs, operation]
  );

  return { operation, setOperation, inputs, updateInput, applyExample, run, result: outcome.result, error: outcome.error };
}
