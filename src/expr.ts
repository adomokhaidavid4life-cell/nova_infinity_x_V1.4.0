import { decimalLiteralToRational, type Rational } from '@/math/rational';
import { CalculusError } from './errors';
import { rat, ratio } from './rationals';

export const FUNCTION_NAMES = [
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
  'exp', 'ln', 'abs',
] as const;

export type FnName = (typeof FUNCTION_NAMES)[number];
export type BinOp = '+' | '-' | '*' | '/' | '^';

export type Expr =
  | { kind: 'num'; value: Rational }
  | { kind: 'const'; name: 'pi' | 'e' }
  | { kind: 'var' }
  | { kind: 'neg'; arg: Expr }
  | { kind: 'bin'; op: BinOp; left: Expr; right: Expr }
  | { kind: 'fn'; name: FnName; arg: Expr };

export const X: Expr = { kind: 'var' };
export const PI: Expr = { kind: 'const', name: 'pi' };
export const E: Expr = { kind: 'const', name: 'e' };
export const num = (n: number | bigint): Expr => ({ kind: 'num', value: rat(n) });
export const numR = (value: Rational): Expr => ({ kind: 'num', value });
export const neg = (arg: Expr): Expr => ({ kind: 'neg', arg });
export const bin = (op: BinOp, left: Expr, right: Expr): Expr => ({ kind: 'bin', op, left, right });
export const fn = (name: FnName, arg: Expr): Expr => ({ kind: 'fn', name, arg });
export const sqrtE = (arg: Expr): Expr => bin('^', arg, numR(ratio(1, 2)));

const MAX_SOURCE_LENGTH = 300;

const WORDS = [...FUNCTION_NAMES, 'sqrt', 'log', 'pi'].sort((a, b) => b.length - a.length);

type Token =
  | { type: 'num'; text: string }
  | { type: 'name'; text: string }
  | { type: 'op'; text: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

function normalize(source: string): string {
  return source
    .replace(/[×·*]/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/gi, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let pos = 0;
  while (pos < source.length) {
    const ch = source[pos];
    const rest = source.slice(pos);
    const number = /^(\d+\.?\d*|\.\d+)/.exec(rest);
    if (number) {
      tokens.push({ type: 'num', text: number[1] });
      pos += number[1].length;
    } else if (/^[a-z]/.test(rest)) {
      const word = WORDS.find((candidate) => rest.startsWith(candidate)) ?? ch;
      tokens.push({ type: 'name', text: word });
      pos += word.length;
    } else if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', text: ch });
      pos += 1;
    } else if (ch === '(') {
      tokens.push({ type: 'lparen' });
      pos += 1;
    } else if (ch === ')') {
      tokens.push({ type: 'rparen' });
      pos += 1;
    } else {
      throw new CalculusError(`The symbol "${ch}" is not understood. Use x, numbers, + - * / ^, brackets, pi and e.`);
    }
  }
  return tokens;
}

export function parseExpression(source: string): Expr {
  const trimmed = source.trim();
  if (trimmed === '') throw new CalculusError('Enter an expression first.');
  if (trimmed.length > MAX_SOURCE_LENGTH) throw new CalculusError(`Keep expressions under ${MAX_SOURCE_LENGTH} characters.`);

  const tokens = tokenize(normalize(trimmed));
  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const incomplete = () => new CalculusError('The expression is incomplete. Check for a missing number or bracket.');

  const startsAtom = (token: Token | undefined): boolean =>
    token !== undefined && (token.type === 'num' || token.type === 'name' || token.type === 'lparen');

  function parseSum(): Expr {
    let left = parseTerm();
    for (;;) {
      const token = peek();
      if (token?.type !== 'op' || (token.text !== '+' && token.text !== '-')) return left;
      pos += 1;
      left = bin(token.text, left, parseTerm());
    }
  }

  function parseTerm(): Expr {
    let left = parseUnary();
    for (;;) {
      const token = peek();
      if (token?.type === 'op' && (token.text === '*' || token.text === '/')) {
        pos += 1;
        left = bin(token.text, left, parseUnary());
      } else if (startsAtom(token)) {
        left = bin('*', left, parseUnary());
      } else {
        return left;
      }
    }
  }

  function parseUnary(): Expr {
    const token = peek();
    if (token?.type === 'op' && token.text === '-') {
      pos += 1;
      return neg(parseUnary());
    }
    if (token?.type === 'op' && token.text === '+') {
      pos += 1;
      return parseUnary();
    }
    return parsePower();
  }

  function parsePower(): Expr {
    const base = parseAtom();
    const token = peek();
    if (token?.type === 'op' && token.text === '^') {
      pos += 1;
      return bin('^', base, parseUnary());
    }
    return base;
  }

  function parseAtom(): Expr {
    const token = peek();
    if (!token) throw incomplete();
    pos += 1;
    if (token.type === 'num') {
      const value = decimalLiteralToRational(token.text);
      if (!value) throw new CalculusError('That number is too large to handle exactly.', 'unsupported');
      return { kind: 'num', value };
    }
    if (token.type === 'lparen') {
      const inner = parseSum();
      if (peek()?.type !== 'rparen') throw new CalculusError('A bracket is not closed. Add the missing ")".');
      pos += 1;
      return inner;
    }
    if (token.type === 'name') return parseName(token.text);
    throw new CalculusError('An operator is missing its left-hand side or a number is missing.');
  }

  function parseName(word: string): Expr {
    const name = word === 'log' ? 'ln' : word;
    if (name === 'x') return X;
    if (name === 'pi') return PI;
    if (name === 'e') return E;
    const isFunction = (FUNCTION_NAMES as readonly string[]).includes(name) || name === 'sqrt';
    if (!isFunction) throw new CalculusError(`"${word}" is not a known name. Use x as the variable.`);
    if (peek()?.type !== 'lparen') throw new CalculusError(`Put brackets after ${word}, for example ${word}(x).`);
    pos += 1;
    const arg = parseSum();
    if (peek()?.type !== 'rparen') throw new CalculusError(`A bracket is not closed after ${word}. Add the missing ")".`);
    pos += 1;
    if (name === 'sqrt') return sqrtE(arg);
    return fn(name as FnName, arg);
  }

  const result = parseSum();
  if (pos < tokens.length) {
    throw new CalculusError('Part of the expression could not be read. Check the symbols near the end.');
  }
  return result;
}

export function parseBound(source: string): Expr {
  const trimmed = source.trim();
  if (trimmed === '') throw new CalculusError('Enter a value.');
  return parseExpression(trimmed);
}

export const isInfinityText = (source: string): 1 | -1 | 0 => {
  const cleaned = source.replace(/\s+/g, '').toLowerCase();
  if (/^\+?(∞|inf|infinity)$/.test(cleaned)) return 1;
  if (/^-(∞|inf|infinity)$/.test(cleaned)) return -1;
  return 0;
};
