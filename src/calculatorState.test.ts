import { describe, expect, it } from 'vitest';
import { calculatorReducer, initialCalculatorState, previewExpression, type CalculatorState } from './calculatorState';

function type(state: CalculatorState, text: string): CalculatorState {
  return [...text].reduce(
    (current, char) => calculatorReducer(current, { type: 'insert', text: char, continuesResult: false }),
    state
  );
}

describe('calculator reducer', () => {
  it('evaluates typed input and stores the answer', () => {
    const typed = type(initialCalculatorState, '2+3*4');
    const solved = calculatorReducer(typed, { type: 'equals' });
    expect(solved.outcome).toMatchObject({ status: 'ok', value: 14 });
    expect(solved.showingResult).toBe(true);
  });

  it('continues from the previous answer when an operator follows a result', () => {
    const solved = calculatorReducer(type(initialCalculatorState, '6*7'), { type: 'equals' });
    const continued = calculatorReducer(solved, { type: 'insert', text: '+', continuesResult: true });
    expect(continued.expression).toBe('ans+');
    expect(continued.showingResult).toBe(false);
  });

  it('starts a new expression when a number follows a result', () => {
    const solved = calculatorReducer(type(initialCalculatorState, '6*7'), { type: 'equals' });
    const restarted = calculatorReducer(solved, { type: 'insert', text: '9', continuesResult: false });
    expect(restarted.expression).toBe('9');
  });

  it('closes open parentheses automatically on equals', () => {
    const solved = calculatorReducer(type(initialCalculatorState, '2*(3+4'), { type: 'equals' });
    expect(solved.expression).toBe('2*(3+4)');
    expect(solved.outcome).toMatchObject({ status: 'ok', value: 14 });
  });

  it('keeps the expression and reports an error outcome for invalid input', () => {
    const failed = calculatorReducer(type(initialCalculatorState, '1/0'), { type: 'equals' });
    expect(failed.outcome?.status).toBe('error');
    expect(failed.expression).toBe('1/0');
  });

  it('removes whole function names on backspace', () => {
    const typed = type(initialCalculatorState, 'sin(');
    expect(calculatorReducer(typed, { type: 'backspace' }).expression).toBe('');
    expect(calculatorReducer(type(initialCalculatorState, '12'), { type: 'backspace' }).expression).toBe('1');
  });

  it('keeps the angle mode and answer when clearing', () => {
    const solved = calculatorReducer(type(initialCalculatorState, '2+2'), { type: 'equals' });
    const angled = calculatorReducer(solved, { type: 'setAngle', angle: 'rad' });
    const cleared = calculatorReducer(angled, { type: 'clear' });
    expect(cleared.expression).toBe('');
    expect(cleared.angle).toBe('rad');
    expect(cleared.ans).toBe(4);
  });

  it('previews the value of a complete expression while typing', () => {
    expect(previewExpression(type(initialCalculatorState, '2+'))).toBeNull();
    expect(previewExpression(type(initialCalculatorState, '2+3'))).toBe(5);
  });

  it('stores results in memory with M+, M- and clears with MC', () => {
    const typed = type(initialCalculatorState, '5*4');
    const added = calculatorReducer(typed, { type: 'memory', operation: 'add' });
    expect(added.memory).toBe(20);
    const subtracted = calculatorReducer(type(added, '-8'), { type: 'memory', operation: 'subtract' });
    expect(subtracted.memory).toBe(20 - (5 * 4 - 8));
    expect(calculatorReducer(subtracted, { type: 'memory', operation: 'clear' }).memory).toBe(0);
  });

  it('reports an error when adding to memory with nothing to store', () => {
    const failed = calculatorReducer(initialCalculatorState, { type: 'memory', operation: 'add' });
    expect(failed.memory).toBe(0);
    expect(failed.outcome?.status).toBe('error');
  });

  it('inserts the memory value through the recall key', () => {
    const stored = calculatorReducer(type(initialCalculatorState, '7'), { type: 'memory', operation: 'add' });
    const recalled = calculatorReducer(type(stored, '*2'), { type: 'equals' });
    expect(recalled.outcome).toMatchObject({ status: 'ok', value: 14 });
    const inserted = calculatorReducer(calculatorReducer(stored, { type: 'clear' }), {
      type: 'insert',
      text: 'mem',
      continuesResult: false,
    });
    expect(calculatorReducer(inserted, { type: 'equals' }).outcome).toMatchObject({ status: 'ok', value: 7 });
  });

  it('negates the current entry with the sign key', () => {
    const negated = calculatorReducer(type(initialCalculatorState, '2+3'), { type: 'toggleSign' });
    expect(negated.expression).toBe('2+-3');
    expect(calculatorReducer(negated, { type: 'equals' }).outcome).toMatchObject({ status: 'ok', value: -1 });
  });

  it('negates the previous result when the sign key follows a result', () => {
    const solved = calculatorReducer(type(initialCalculatorState, '6*7'), { type: 'equals' });
    const negated = calculatorReducer(solved, { type: 'toggleSign' });
    expect(negated.expression).toBe('-ans');
    expect(calculatorReducer(negated, { type: 'equals' }).outcome).toMatchObject({ status: 'ok', value: -42 });
  });

  it('records each successful calculation in history, newest first', () => {
    const first = calculatorReducer(type(initialCalculatorState, '2+2'), { type: 'equals' });
    const second = calculatorReducer(
      calculatorReducer(first, { type: 'insert', text: '9', continuesResult: false }),
      { type: 'equals' }
    );
    expect(second.history.map((entry) => entry.expression)).toEqual(['9', '2+2']);
    expect(second.history[0].value).toBe(9);
  });

  it('does not record failed calculations in history', () => {
    const failed = calculatorReducer(type(initialCalculatorState, '1/0'), { type: 'equals' });
    expect(failed.history).toHaveLength(0);
  });

  it('loads a previous expression for editing and clears the old result', () => {
    const solved = calculatorReducer(type(initialCalculatorState, '3^2'), { type: 'equals' });
    const loaded = calculatorReducer(solved, { type: 'setExpression', expression: '3^3' });
    expect(loaded.expression).toBe('3^3');
    expect(loaded.showingResult).toBe(false);
    expect(calculatorReducer(loaded, { type: 'equals' }).outcome).toMatchObject({ status: 'ok', value: 27 });
  });

  it('keeps history and memory through AC, but clears the history on request', () => {
    const solved = calculatorReducer(type(initialCalculatorState, '4+4'), { type: 'equals' });
    const stored = calculatorReducer(solved, { type: 'memory', operation: 'add' });
    const cleared = calculatorReducer(stored, { type: 'clear' });
    expect(cleared.history).toHaveLength(1);
    expect(cleared.memory).toBe(8);
    expect(calculatorReducer(cleared, { type: 'clearHistory' }).history).toHaveLength(0);
  });

  it('removes a whole digit-bearing function name on backspace', () => {
    const typed = type(initialCalculatorState, 'log2(');
    expect(calculatorReducer(typed, { type: 'backspace' }).expression).toBe('');
  });
});
