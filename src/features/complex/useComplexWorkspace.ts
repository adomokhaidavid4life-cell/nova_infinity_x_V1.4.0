import { useCallback, useState } from 'react';
import { MathError } from '@/math/errors';
import { parseComplex, runComplexOperation, toComplex, type Complex, type ComplexInputs, type ComplexOperation, type ComplexResult } from '@/complex';
import { DEFAULT_INPUTS, DEFAULT_OPERATION } from './complexConfig';

const GENERIC_ERROR = 'Something went wrong while working this out. Check the inputs and try again.';

function formatInputPart(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

export function formatComplexInput(re: number, im: number): string {
  const sign = Math.round(im * 10) / 10 < 0 ? '-' : '+';
  return `${formatInputPart(re)} ${sign} ${formatInputPart(Math.abs(im))}i`;
}

export function parseOptionalComplex(text: string): Complex | null {
  try {
    return toComplex(parseComplex(text));
  } catch {
    return null;
  }
}

function resizeCoefficients(current: readonly string[], length: number): string[] {
  if (length > current.length) {
    return [...Array.from({ length: length - current.length }, () => '0'), ...current];
  }
  return current.slice(current.length - length);
}

export function useComplexWorkspace() {
  const [operation, setOperationState] = useState<ComplexOperation>(DEFAULT_OPERATION);
  const [inputs, setInputs] = useState<ComplexInputs>(DEFAULT_INPUTS);
  const [result, setResult] = useState<ComplexResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback((nextOperation: ComplexOperation, nextInputs: ComplexInputs) => {
    try {
      setResult(runComplexOperation(nextOperation, nextInputs));
      setError(null);
    } catch (caught) {
      setResult(null);
      setError(caught instanceof MathError ? caught.message : GENERIC_ERROR);
    }
  }, []);

  const run = useCallback(() => execute(operation, inputs), [execute, operation, inputs]);

  const setOperation = useCallback((next: ComplexOperation) => {
    setOperationState(next);
    setResult(null);
    setError(null);
  }, []);

  const updateInput = useCallback(<K extends keyof ComplexInputs>(key: K, value: ComplexInputs[K]) => {
    setInputs((previous) => ({ ...previous, [key]: value }));
  }, []);

  const setDegree = useCallback((degree: number) => {
    setInputs((previous) => ({ ...previous, coefficients: resizeCoefficients(previous.coefficients, degree + 1) }));
  }, []);

  const dragZ = useCallback(
    (re: number, im: number) => {
      const next = { ...inputs, z: formatComplexInput(re, im) };
      setInputs(next);
      if (result) execute(operation, next);
    },
    [execute, inputs, operation, result]
  );

  return { operation, setOperation, inputs, updateInput, setDegree, run, result, error, dragZ };
}
