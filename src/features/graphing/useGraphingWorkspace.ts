import { useCallback, useEffect, useRef, useState } from 'react';
import { CalculusError } from '@/calculus/errors';
import { compileWithParameters, formulaOf, type CompiledFunction } from '@/graphing/functions';
import {
  advance,
  findParameters,
  MAX_PARAMETERS,
  newParameter,
  valuesOf,
  withRange,
  withValue,
  type ParameterSettings,
} from '@/graphing/parameters';
import { equalScaleViewport, type Viewport } from '@/graphing/viewport';
import { MAX_FUNCTIONS, PLOT_PALETTE } from './graphingConfig';

const GENERIC_ERROR = 'That expression could not be read. Check the brackets and function names, then try again.';

export interface PlotFunction {
  readonly id: number;
  readonly color: string;
  readonly visible: boolean;
  /** The formula as typed, in which letters such as a and b stand for adjustable parameters. */
  readonly template: string;
  readonly parameters: readonly ParameterSettings[];
  /** The formula compiled for the current parameter values. */
  readonly compiled: CompiledFunction;
  /** Set when the current parameter values make the formula unreadable. The last good curve stays on screen. */
  readonly problem: string | null;
}

export interface CursorPosition {
  readonly x: number;
  readonly y: number;
}

function recompile(item: PlotFunction, parameters: readonly ParameterSettings[]): PlotFunction {
  try {
    return { ...item, parameters, compiled: compileWithParameters(item.template, valuesOf(parameters)), problem: null };
  } catch (caught) {
    return { ...item, parameters, problem: caught instanceof CalculusError ? caught.message : GENERIC_ERROR };
  }
}

export function useGraphingWorkspace() {
  const [functions, setFunctions] = useState<PlotFunction[]>([]);
  const [nextId, setNextId] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [view, setView] = useState<Viewport>(() => equalScaleViewport(800, 500));
  const [showGrid, setShowGrid] = useState(true);
  const [cursor, setCursor] = useState<CursorPosition | null>(null);
  const [error, setError] = useState<string | null>(null);

  const latest = useRef(functions);
  latest.current = functions;
  const directions = useRef(new Map<string, 1 | -1>());

  const addFunction = useCallback(
    (text: string): boolean => {
      if (functions.length >= MAX_FUNCTIONS) {
        setError(`You can plot up to ${MAX_FUNCTIONS} functions at once. Remove one to add another.`);
        return false;
      }
      const template = formulaOf(text);
      const names = findParameters(template);
      if (names.length > MAX_PARAMETERS) {
        setError(`A function can have up to ${MAX_PARAMETERS} parameters (letters such as a, b, c). This one uses ${names.length}.`);
        return false;
      }
      const parameters = names.map(newParameter);
      let compiled: CompiledFunction;
      try {
        compiled = compileWithParameters(template, valuesOf(parameters));
      } catch (caught) {
        setError(caught instanceof CalculusError ? caught.message : GENERIC_ERROR);
        return false;
      }
      const id = nextId;
      setFunctions((previous) => [
        ...previous,
        { id, color: PLOT_PALETTE[(id - 1) % PLOT_PALETTE.length], visible: true, template, parameters, compiled, problem: null },
      ]);
      setNextId(id + 1);
      setSelectedId(id);
      setError(null);
      return true;
    },
    [functions.length, nextId],
  );

  const removeFunction = useCallback((id: number) => {
    setFunctions((previous) => previous.filter((item) => item.id !== id));
    setSelectedId((current) => (current === id ? null : current));
  }, []);

  const toggleFunction = useCallback((id: number) => {
    setFunctions((previous) => previous.map((item) => (item.id === id ? { ...item, visible: !item.visible } : item)));
  }, []);

  const changeParameter = useCallback((id: number, name: string, change: (parameter: ParameterSettings) => ParameterSettings) => {
    setFunctions((previous) =>
      previous.map((item) =>
        item.id === id ? recompile(item, item.parameters.map((parameter) => (parameter.name === name ? change(parameter) : parameter))) : item,
      ),
    );
  }, []);

  const setParameterValue = useCallback((id: number, name: string, value: number) => changeParameter(id, name, (parameter) => withValue(parameter, value)), [changeParameter]);

  const setParameterRange = useCallback(
    (id: number, name: string, min: number, max: number) => changeParameter(id, name, (parameter) => withRange(parameter, min, max)),
    [changeParameter],
  );

  const toggleParameterPlaying = useCallback(
    (id: number, name: string) => changeParameter(id, name, (parameter) => ({ ...parameter, playing: !parameter.playing })),
    [changeParameter],
  );

  const animating = functions.some((item) => item.parameters.some((parameter) => parameter.playing));
  useEffect(() => {
    if (!animating) return undefined;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = latest.current.map((item) => {
        if (!item.parameters.some((parameter) => parameter.playing)) return item;
        const moved = item.parameters.map((parameter) => {
          if (!parameter.playing) return parameter;
          const key = `${item.id}:${parameter.name}`;
          const step = advance(parameter, directions.current.get(key) ?? 1, seconds);
          directions.current.set(key, step.direction);
          return step.parameter;
        });
        return recompile(item, moved);
      });
      latest.current = next;
      setFunctions(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animating]);

  const resetView = useCallback((width: number, height: number) => {
    setView(equalScaleViewport(width, height));
  }, []);

  const selected = functions.find((item) => item.id === selectedId) ?? functions[0] ?? null;

  return {
    functions,
    selected,
    view,
    setView,
    showGrid,
    setShowGrid,
    cursor,
    setCursor,
    error,
    clearError: () => setError(null),
    addFunction,
    removeFunction,
    toggleFunction,
    setParameterValue,
    setParameterRange,
    toggleParameterPlaying,
    selectFunction: setSelectedId,
    resetView,
  };
}
