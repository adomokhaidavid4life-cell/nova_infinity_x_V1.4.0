import { useCallback, useState } from 'react';
import { MathError } from '@/math/errors';
import { MAX_DIMENSION, runLinearOperation, type LinearInputs, type LinearOperation, type LinearResult } from '@/linear';
import { DEFAULT_INPUTS, DEFAULT_OPERATION } from './linearConfig';

const GENERIC_ERROR = 'Something went wrong while working this out. Check the inputs and try again.';

export function resizeGrid(grid: readonly (readonly string[])[], rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => grid[r]?.[c] ?? '0')
  );
}

export function resizeList(list: readonly string[], length: number): string[] {
  return Array.from({ length }, (_, i) => list[i] ?? '0');
}

export function clampDimension(value: number): number {
  return Math.min(MAX_DIMENSION, Math.max(1, value));
}

export function useLinearWorkspace() {
  const [operation, setOperationState] = useState<LinearOperation>(DEFAULT_OPERATION);
  const [inputs, setInputs] = useState<LinearInputs>(DEFAULT_INPUTS);
  const [result, setResult] = useState<LinearResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback((nextOperation: LinearOperation, nextInputs: LinearInputs) => {
    try {
      setResult(runLinearOperation(nextOperation, nextInputs));
      setError(null);
    } catch (caught) {
      setResult(null);
      setError(caught instanceof MathError ? caught.message : GENERIC_ERROR);
    }
  }, []);

  const run = useCallback(() => execute(operation, inputs), [execute, operation, inputs]);

  const setOperation = useCallback((next: LinearOperation) => {
    setOperationState(next);
    setResult(null);
    setError(null);
  }, []);

  const updateCell = useCallback((key: 'A' | 'B', row: number, col: number, value: string) => {
    setInputs((previous) => ({
      ...previous,
      [key]: previous[key].map((line, r) =>
        r === row ? line.map((cell, c) => (c === col ? value : cell)) : line
      ),
    }));
  }, []);

  const updateEntry = useCallback((key: 'u' | 'v' | 'rhs', index: number, value: string) => {
    setInputs((previous) => ({
      ...previous,
      [key]: previous[key].map((cell, i) => (i === index ? value : cell)),
    }));
  }, []);

  const updateScalar = useCallback((key: 'scalar' | 'exponent', value: string) => {
    setInputs((previous) => ({ ...previous, [key]: value }));
  }, []);

  const resizeMatrix = useCallback((key: 'A' | 'B', rows: number, cols: number) => {
    setInputs((previous) => ({
      ...previous,
      [key]: resizeGrid(previous[key], rows, cols),
      ...(key === 'A' ? { rhs: resizeList(previous.rhs, rows) } : {}),
    }));
  }, []);

  const resizeVectors = useCallback((length: number) => {
    setInputs((previous) => ({ ...previous, u: resizeList(previous.u, length), v: resizeList(previous.v, length) }));
  }, []);

  return {
    operation,
    setOperation,
    inputs,
    updateCell,
    updateEntry,
    updateScalar,
    resizeMatrix,
    resizeVectors,
    run,
    result,
    error,
  };
}
