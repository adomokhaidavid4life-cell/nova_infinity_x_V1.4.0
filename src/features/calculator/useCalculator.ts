import { useEffect, useMemo, useReducer } from 'react';
import {
  calculatorReducer,
  initialCalculatorState,
  previewExpression,
  type KeyAction,
} from './calculatorState';

const insert = (text: string, continuesResult = false): KeyAction => ({
  type: 'insert',
  text,
  continuesResult,
});

const KEYBOARD_ACTIONS = new Map<string, KeyAction>([
  ['+', insert('+', true)],
  ['-', insert('-', true)],
  ['*', insert('*', true)],
  ['/', insert('/', true)],
  ['^', insert('^', true)],
  ['%', insert('%', true)],
  ['!', insert('!', true)],
  ['(', insert('(')],
  [')', insert(')')],
  [',', insert(',')],
  ['Enter', { type: 'equals' }],
  ['=', { type: 'equals' }],
  ['Backspace', { type: 'backspace' }],
  ['Escape', { type: 'clear' }],
  ['Delete', { type: 'clear' }],
]);

export function useCalculator() {
  const [state, dispatch] = useReducer(calculatorReducer, initialCalculatorState);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const action = /^[0-9.]$/.test(event.key) ? insert(event.key) : KEYBOARD_ACTIONS.get(event.key);
      if (!action) return;
      event.preventDefault();
      dispatch(action);
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const preview = useMemo(() => previewExpression(state), [state]);

  return { state, preview, dispatch };
}
