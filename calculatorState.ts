import { autoCloseParentheses, evaluateDetailed, type AngleMode, type Rational } from '@/math';
import { toggleSign } from './expressionEdit';

export const MAX_HISTORY_ENTRIES = 30;

export type KeyAction =
  | { type: 'insert'; text: string; continuesResult: boolean }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'equals' }
  | { type: 'toggleSign' }
  | { type: 'memory'; operation: 'add' | 'subtract' | 'clear' };

export type CalculatorAction =
  | KeyAction
  | { type: 'setAngle'; angle: AngleMode }
  | { type: 'setExpression'; expression: string }
  | { type: 'clearHistory' };

export type Outcome =
  | { status: 'ok'; value: number; exact: Rational | null }
  | { status: 'error'; message: string };

export interface HistoryEntry {
  id: number;
  expression: string;
  value: number;
  exact: Rational | null;
}

export interface CalculatorState {
  expression: string;
  angle: AngleMode;
  ans: number | null;
  memory: number;
  outcome: Outcome | null;
  showingResult: boolean;
  history: HistoryEntry[];
  nextId: number;
}

export const initialCalculatorState: CalculatorState = {
  expression: '',
  angle: 'deg',
  ans: null,
  memory: 0,
  outcome: null,
  showingResult: false,
  history: [],
  nextId: 1,
};

function evaluationOptions(state: CalculatorState) {
  return { angle: state.angle, ans: state.ans ?? undefined, memory: state.memory };
}

function removeLastToken(expression: string): string {
  const namedToken = /[a-z][a-z0-9]*\(?$/.exec(expression);
  return namedToken ? expression.slice(0, -namedToken[0].length) : expression.slice(0, -1);
}

export function previewExpression(state: CalculatorState): number | null {
  if (state.showingResult || state.expression === '') return null;
  try {
    return evaluateDetailed(autoCloseParentheses(state.expression), evaluationOptions(state)).value;
  } catch {
    return null;
  }
}

function currentValue(state: CalculatorState): number | null {
  if (state.outcome?.status === 'ok') return state.outcome.value;
  return previewExpression(state);
}

export function calculatorReducer(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case 'insert': {
      if (!state.showingResult) {
        return { ...state, expression: state.expression + action.text, outcome: null };
      }
      const prefix = action.continuesResult ? 'ans' : '';
      return { ...state, expression: prefix + action.text, outcome: null, showingResult: false };
    }
    case 'backspace':
      if (state.showingResult) {
        return { ...state, expression: '', outcome: null, showingResult: false };
      }
      return { ...state, expression: removeLastToken(state.expression), outcome: null };
    case 'clear':
      return { ...state, expression: '', outcome: null, showingResult: false };
    case 'toggleSign': {
      const base = state.showingResult ? 'ans' : state.expression;
      return { ...state, expression: toggleSign(base), outcome: null, showingResult: false };
    }
    case 'memory': {
      if (action.operation === 'clear') return { ...state, memory: 0 };
      const value = currentValue(state);
      if (value === null) {
        return {
          ...state,
          outcome: { status: 'error', message: 'Enter a value or calculate a result before using memory' },
        };
      }
      const memory = action.operation === 'add' ? state.memory + value : state.memory - value;
      return { ...state, memory };
    }
    case 'equals': {
      if (state.showingResult || state.expression.trim() === '') return state;
      const expression = autoCloseParentheses(state.expression);
      try {
        const result = evaluateDetailed(expression, evaluationOptions(state));
        const entry: HistoryEntry = {
          id: state.nextId,
          expression,
          value: result.value,
          exact: result.exact,
        };
        return {
          ...state,
          expression,
          ans: result.value,
          outcome: { status: 'ok', value: result.value, exact: result.exact },
          showingResult: true,
          history: [entry, ...state.history].slice(0, MAX_HISTORY_ENTRIES),
          nextId: state.nextId + 1,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Something went wrong';
        return { ...state, outcome: { status: 'error', message }, showingResult: false };
      }
    }
    case 'setAngle':
      return { ...state, angle: action.angle };
    case 'setExpression':
      return { ...state, expression: action.expression, outcome: null, showingResult: false };
    case 'clearHistory':
      return { ...state, history: [] };
  }
}
