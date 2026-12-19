import { useCallback, useEffect, useState } from 'react';
import { AlgebraError, runOperation, type AlgebraOperation, type AlgebraResult } from '@/algebra';
import { deleteAllHistory, HISTORY_LIMIT, listHistory, saveHistory, type HistoryEntry } from './algebraHistory';

const GENERIC_ERROR = 'Something went wrong while working this out. Check the expression and try again.';

export type HistoryStatus = 'loading' | 'ready' | 'error';

export function useAlgebraWorkspace() {
  const [operation, setOperation] = useState<AlgebraOperation>('simplify');
  const [input, setInput] = useState('');
  const [substitutions, setSubstitutions] = useState('');
  const [result, setResult] = useState<AlgebraResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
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

  const run = useCallback(async () => {
    let next: AlgebraResult;
    try {
      next = runOperation(operation, input, substitutions);
    } catch (caught) {
      setResult(null);
      setError(caught instanceof AlgebraError ? caught.message : GENERIC_ERROR);
      return;
    }
    setError(null);
    setResult(next);
    setHistoryNotice(null);
    try {
      const entry = await saveHistory({
        operation,
        input: input.trim(),
        substitutions: substitutions.trim(),
        result: next,
      });
      setHistory((previous) => [entry, ...previous].slice(0, HISTORY_LIMIT));
    } catch {
      setHistoryNotice('This calculation could not be saved to history.');
    }
  }, [operation, input, substitutions]);

  const recall = useCallback((entry: HistoryEntry) => {
    setOperation(entry.operation);
    setInput(entry.input);
    setSubstitutions(entry.substitutions);
    setResult(entry.result);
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
    operation,
    input,
    substitutions,
    result,
    error,
    history,
    historyStatus,
    historyNotice,
    setOperation,
    setInput,
    setSubstitutions,
    run,
    recall,
    clearHistory,
    retryHistory: refreshHistory,
  };
}
