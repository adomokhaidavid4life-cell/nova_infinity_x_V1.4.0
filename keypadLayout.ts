import type { KeyAction } from './calculatorState';

export type KeyTone = 'fn' | 'digit' | 'operator' | 'utility' | 'memory' | 'accent' | 'equals';

export interface KeyDefinition {
  id: string;
  label: string;
  ariaLabel?: string;
  tone: KeyTone;
  action: KeyAction;
}

export interface FunctionTab {
  id: string;
  label: string;
  hint: string;
  keys: KeyDefinition[];
}

const insert = (text: string, continuesResult = false): KeyAction => ({
  type: 'insert',
  text,
  continuesResult,
});

const fn = (label: string, text: string, ariaLabel?: string): KeyDefinition => ({
  id: label,
  label,
  ariaLabel,
  tone: 'fn',
  action: insert(text),
});

const digit = (label: string): KeyDefinition => ({
  id: label,
  label,
  tone: 'digit',
  action: insert(label),
});

const operator = (label: string, text: string, ariaLabel: string): KeyDefinition => ({
  id: label,
  label,
  ariaLabel,
  tone: 'operator',
  action: insert(text, true),
});

export const MEMORY_KEYS: KeyDefinition[] = [
  { id: 'mc', label: 'MC', ariaLabel: 'Memory clear', tone: 'memory', action: { type: 'memory', operation: 'clear' } },
  { id: 'mr', label: 'MR', ariaLabel: 'Memory recall', tone: 'memory', action: insert('mem') },
  { id: 'm-', label: 'M−', ariaLabel: 'Subtract result from memory', tone: 'memory', action: { type: 'memory', operation: 'subtract' } },
  { id: 'm+', label: 'M+', ariaLabel: 'Add result to memory', tone: 'memory', action: { type: 'memory', operation: 'add' } },
];

export const NUMBER_PAD_KEYS: KeyDefinition[] = [
  { id: 'ac', label: 'AC', ariaLabel: 'All clear', tone: 'utility', action: { type: 'clear' } },
  { id: 'delete', label: '⌫', ariaLabel: 'Delete last entry', tone: 'utility', action: { type: 'backspace' } },
  fn('(', '(', 'Open parenthesis'),
  fn(')', ')', 'Close parenthesis'),
  digit('7'),
  digit('8'),
  digit('9'),
  operator('÷', '/', 'Divide'),
  digit('4'),
  digit('5'),
  digit('6'),
  operator('×', '*', 'Multiply'),
  digit('1'),
  digit('2'),
  digit('3'),
  operator('−', '-', 'Subtract'),
  digit('0'),
  digit('.'),
  { id: 'exp', label: 'EE', ariaLabel: 'Scientific notation exponent', tone: 'fn', action: insert('E') },
  operator('+', '+', 'Add'),
  { id: 'sign', label: '±', ariaLabel: 'Switch sign', tone: 'accent', action: { type: 'toggleSign' } },
  { id: 'ans', label: 'Ans', ariaLabel: 'Previous answer', tone: 'accent', action: insert('ans') },
  fn(',', ',', 'Argument separator'),
  { id: 'percent', label: '%', ariaLabel: 'Percent', tone: 'operator', action: insert('%', true) },
];

export const EQUALS_KEY: KeyDefinition = {
  id: 'equals',
  label: '=',
  ariaLabel: 'Equals',
  tone: 'equals',
  action: { type: 'equals' },
};

export const FUNCTION_TABS: FunctionTab[] = [
  {
    id: 'trig',
    label: 'Trig',
    hint: 'Sine, cosine and tangent use the DEG / RAD setting shown above.',
    keys: [
      fn('sin', 'sin('),
      fn('cos', 'cos('),
      fn('tan', 'tan('),
      fn('π', 'pi', 'Pi'),
      fn('sin⁻¹', 'asin(', 'Arcsine'),
      fn('cos⁻¹', 'acos(', 'Arccosine'),
      fn('tan⁻¹', 'atan(', 'Arctangent'),
      fn('e', 'e', 'Euler number'),
    ],
  },
  {
    id: 'hyperbolic',
    label: 'Hyper',
    hint: 'Hyperbolic functions do not depend on the angle unit.',
    keys: [
      fn('sinh', 'sinh('),
      fn('cosh', 'cosh('),
      fn('tanh', 'tanh('),
      fn('|x|', 'abs(', 'Absolute value'),
      fn('sinh⁻¹', 'asinh(', 'Inverse hyperbolic sine'),
      fn('cosh⁻¹', 'acosh(', 'Inverse hyperbolic cosine'),
      fn('tanh⁻¹', 'atanh(', 'Inverse hyperbolic tangent'),
    ],
  },
  {
    id: 'powers',
    label: 'Powers',
    hint: 'Squares, cubes and any power. ⁿ√ takes the index first: root(3, 27) = 3.',
    keys: [
      { id: 'square', label: 'x²', ariaLabel: 'Square', tone: 'fn', action: insert('^2', true) },
      { id: 'cube', label: 'x³', ariaLabel: 'Cube', tone: 'fn', action: insert('^3', true) },
      { id: 'power', label: 'xʸ', ariaLabel: 'Power', tone: 'fn', action: insert('^', true) },
      { id: 'sqrt', label: '√', ariaLabel: 'Square root', tone: 'fn', action: insert('sqrt(') },
      { id: 'cbrt', label: '∛', ariaLabel: 'Cube root', tone: 'fn', action: insert('cbrt(') },
      { id: 'root', label: 'ⁿ√', ariaLabel: 'Nth root, type root(n, x)', tone: 'fn', action: insert('root(') },
      { id: 'factorial', label: 'x!', ariaLabel: 'Factorial', tone: 'fn', action: insert('!', true) },
      { id: 'ten-power', label: '10ˣ', ariaLabel: 'Ten to the power', tone: 'fn', action: insert('10^') },
    ],
  },
  {
    id: 'logs',
    label: 'Logs',
    hint: 'log(x) is base 10. For any other base type log(x, b), such as log(81, 3).',
    keys: [
      fn('ln', 'ln(', 'Natural logarithm'),
      fn('log', 'log(', 'Logarithm base 10'),
      fn('log₂', 'log2(', 'Logarithm base 2'),
      fn('eˣ', 'exp(', 'Exponential, e to the power'),
      fn('logₐ', 'log(', 'Logarithm with any base, type log(x, b)'),
      fn('nPr', 'npr(', 'Permutations, type nPr(n, k)'),
      fn('nCr', 'ncr(', 'Combinations, type nCr(n, k)'),
    ],
  },
];
