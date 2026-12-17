import { useCallback, useEffect, useState } from 'react';
import { CalculusError } from '@/calculus/errors';
import { EMPTY_VALUES, getTab, type CalculusExample, type CalculusOutput, type CalculusValues, type FieldId, type TabId } from './calculusConfig';
import { runCalculus } from './calculusRunners';
import { deleteAllHistory, HISTORY_LIMIT, listHistory, saveHistory, type CalculusHistoryEntry } from './calculusHistory';

const GENERIC_ERROR = 'Something went wrong while working this out. Check the function and limits, then try again.';

export type HistoryStatus = 'loading' | 'ready' | 'error';

const defaultOperation = (tab: TabId): string => getTab(tab).operations[0]?.id ?? '';

export function useCalculusWorkspace() {
  const [tab, setTabState] = useState<TabId>('differentiate');
  const [operation, setOperation] = useState<string>(defaultOperation('differentiate'));
  const [values, setValues] = useState<CalculusValues>(EMPTY_VALUES);
  const [output, setOutput] = useState<CalculusOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<CalculusHistoryEntry[]>([]);
  const [historyStatus, setHistoryStatus] = useState<HistoryStatus>('loading');
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);

  const refreshHistory = useCallback(async () => {
    setHistoryStatus('loading');
    try {
      setHistory(await listHistory());
      setHistoryStatus('ready');
    } catch {
      setHistoryStatus('error');
    }
  }, []);

  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  const setTab = useCallback((next: TabId) => {
    setTabState(next);
    setOperation(defaultOperation(next));
    setOutput(null);
    setError(null);
  }, []);

  const setValue = useCallback((field: FieldId, text: string) => {
    setValues((previous) => ({ ...previous, [field]: text }));
  }, []);

  const run = useCallback(async () => {
    let next: CalculusOutput;
    try {
      next = runCalculus(tab, operation, values);
    } catch (caught) {
      setOutput(null);
      setError(caught instanceof CalculusError ? caught.message : GENERIC_ERROR);
      return;
    }
    setError(null);
    setOutput(next);
    setHistoryNotice(null);
    try {
      const entry = await saveHistory({ tab, operation, values: trimValues(values), output: next });
      setHistory((previous) => [entry, ...previous].slice(0, HISTORY_LIMIT));
    } catch {
      setHistoryNotice('This calculation could not be saved to history.');
    }
  }, [tab, operation, values]);

  const applyExample = useCallback((example: CalculusExample) => {
    setOperation(example.operation ?? defaultOperation(tab));
    setValues({ ...EMPTY_VALUES, ...example.values });
    setOutput(null);
    setError(null);
  }, [tab]);

  const recall = useCallback((entry: CalculusHistoryEntry) => {
    setTabState(entry.tab);
    setOperation(entry.operation);
    setValues(entry.values);
    setOutput(entry.output);
    setError(null);
  }, []);

  const clearHistory = useCallback(async () => {
    try {
      await deleteAllHistory();
      setHistory([]);
      setHistoryNotice(null);
    } catch {
      setHistoryNotice('History could not be cleared. Try again.');
    }
  }, []);

  return {
    tab,
    operation,
    values,
    output,
    error,
    history,
    historyStatus,
    historyNotice,
    setTab,
    setOperation,
    setValue,
    run,
    applyExample,
    recall,
    clearHistory,
    retryHistory: refreshHistory,
  };
}

function trimValues(values: CalculusValues): CalculusValues {
  return {
    expr: values.expr.trim(),
    lower: values.lower.trim(),
    upper: values.upper.trim(),
    point: values.point.trim(),
  };
}
