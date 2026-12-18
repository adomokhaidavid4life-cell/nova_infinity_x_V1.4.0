import { SeriesError } from './errors';

export type TermFunction = (n: number) => number;

const FUNCTIONS: Readonly<Record<string, (x: number) => number>> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: (x) => (Math.abs(x) > 1 ? Number.NaN : Math.asin(x)),
  acos: (x) => (Math.abs(x) > 1 ? Number.NaN : Math.acos(x)),
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  asinh: Math.asinh,
  acosh: (x) => (x < 1 ? Number.NaN : Math.acosh(x)),
  atanh: (x) => (Math.abs(x) > 1 ? Number.NaN : Math.atanh(x)),
  exp: Math.exp,
  ln: (x) => (x < 0 ? Number.NaN : x === 0 ? Number.NEGATIVE_INFINITY : Math.log(x)),
  log: (x) => (x < 0 ? Number.NaN : x === 0 ? Number.NEGATIVE_INFINITY : Math.log(x)),
  sqrt: (x) => (x < 0 ? Number.NaN : Math.sqrt(x)),
  cbrt: Math.cbrt,
  abs: Math.abs,
};

const WORDS = [...Object.keys(FUNCTIONS), 'pi'].sort((a, b) => b.length - a.length);
const MAX_SOURCE_LENGTH = 200;
const MAX_FACTORIAL = 170;

const FACTORIALS: number[] = [1];
for (let i = 1; i <= MAX_FACTORIAL; i += 1) FACTORIALS.push(FACTORIALS[i - 1] * i);

/** n! for whole numbers; undefined for anything else, and infinite beyond what a double can hold. */
export function factorialOf(x: number): number {
  if (!Number.isInteger(x) || x < 0) return Number.NaN;
  return x > MAX_FACTORIAL ? Number.POSITIVE_INFINITY : FACTORIALS[x];
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'name'; text: string }
  | { type: 'op'; text: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'bang' };

function normalize(source: string): string {
  return source
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/gi, 'pi')
    .replace(/√\s*(\d+\.?\d*|[nNxX]|pi)/g, 'sqrt($1)')
    .replace(/√/g, 'sqrt')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function tokenize(source: string, variable: string): Token[] {
  const tokens: Token[] = [];
  let pos = 0;
  while (pos < source.length) {
    const rest = source.slice(pos);
    const number = /^(\d+\.?\d*|\.\d+)/.exec(rest);
    if (number) {
      tokens.push({ type: 'num', value: Number(number[1]) });
      pos += number[1].length;
    } else if (/^[a-z]/.test(rest)) {
      const word = WORDS.find((candidate) => rest.startsWith(candidate));
      const text = word ?? rest[0];
      if (!word && text !== variable && text !== 'e') {
        throw new SeriesError(`"${text}" is not known here. Use ${variable} as the variable, and e or pi for the constants.`);
      }
      tokens.push({ type: 'name', text });
      pos += text.length;
    } else if ('+-*/^'.includes(rest[0])) {
      tokens.push({ type: 'op', text: rest[0] as '+' | '-' | '*' | '/' | '^' });
      pos += 1;
    } else if (rest[0] === '(') {
      tokens.push({ type: 'lparen' });
      pos += 1;
    } else if (rest[0] === ')') {
      tokens.push({ type: 'rparen' });
      pos += 1;
    } else if (rest[0] === '!') {
      tokens.push({ type: 'bang' });
      pos += 1;
    } else {
      throw new SeriesError(`The symbol "${rest[0]}" is not understood. Use ${variable}, numbers, + - * / ^ !, brackets, and functions such as sin, ln, sqrt.`);
    }
  }
  return tokens;
}

type Node = (v: number) => number;

/**
 * Compiles a formula in one variable, such as "(-1)^n / (2n+1)" or "n! / n^n", to a fast function.
 * log means the natural logarithm, as in the Calculus workspace. Factorials are defined for whole numbers.
 */
export function compileTerm(source: string, variable = 'n'): TermFunction {
  const trimmed = source.trim();
  if (trimmed === '') throw new SeriesError(`Enter a formula in ${variable}, such as 1/${variable}^2.`);
  if (trimmed.length > MAX_SOURCE_LENGTH) throw new SeriesError(`Keep formulas under ${MAX_SOURCE_LENGTH} characters.`);

  const tokens = tokenize(normalize(trimmed), variable);
  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const incomplete = () => new SeriesError('The formula is incomplete. Check for a missing number or bracket.');
  const startsAtom = (token: Token | undefined): boolean => token !== undefined && (token.type === 'num' || token.type === 'name' || token.type === 'lparen');

  function parseSum(): Node {
    let left = parseTerm();
    for (;;) {
      const token = peek();
      if (token?.type !== 'op' || (token.text !== '+' && token.text !== '-')) return left;
      pos += 1;
      const l = left;
      const r = parseTerm();
      left = token.text === '+' ? (v) => l(v) + r(v) : (v) => l(v) - r(v);
    }
  }

  function parseTerm(): Node {
    let left = parseUnary();
    for (;;) {
      const token = peek();
      const l = left;
      if (token?.type === 'op' && (token.text === '*' || token.text === '/')) {
        pos += 1;
        const r = parseUnary();
        left = token.text === '*' ? (v) => l(v) * r(v) : (v) => l(v) / r(v);
      } else if (startsAtom(token)) {
        const r = parseUnary();
        left = (v) => l(v) * r(v);
      } else {
        return left;
      }
    }
  }

  function parseUnary(): Node {
    const token = peek();
    if (token?.type === 'op' && token.text === '-') {
      pos += 1;
      const inner = parseUnary();
      return (v) => -inner(v);
    }
    if (token?.type === 'op' && token.text === '+') {
      pos += 1;
      return parseUnary();
    }
    return parsePower();
  }

  function parsePower(): Node {
    const base = parsePostfix();
    const token = peek();
    if (token?.type === 'op' && token.text === '^') {
      pos += 1;
      const exponent = parseUnary();
      return (v) => Math.pow(base(v), exponent(v));
    }
    return base;
  }

  function parsePostfix(): Node {
    let node = parseAtom();
    while (peek()?.type === 'bang') {
      pos += 1;
      const inner = node;
      node = (v) => factorialOf(inner(v));
    }
    return node;
  }

  function parseAtom(): Node {
    const token = peek();
    if (!token) throw incomplete();
    pos += 1;
    if (token.type === 'num') {
      const value = token.value;
      return () => value;
    }
    if (token.type === 'lparen') {
      const inner = parseSum();
      if (peek()?.type !== 'rparen') throw new SeriesError('A bracket is not closed. Add the missing ")".');
      pos += 1;
      return inner;
    }
    if (token.type === 'name') {
      if (token.text === variable) return (v) => v;
      if (token.text === 'e') return () => Math.E;
      if (token.text === 'pi') return () => Math.PI;
      const apply = FUNCTIONS[token.text];
      if (peek()?.type !== 'lparen') throw new SeriesError(`Put brackets after ${token.text}, for example ${token.text}(${variable}).`);
      pos += 1;
      const inner = parseSum();
      if (peek()?.type !== 'rparen') throw new SeriesError(`A bracket is not closed after ${token.text}. Add the missing ")".`);
      pos += 1;
      return (v) => apply(inner(v));
    }
    throw new SeriesError('An operator is missing its left-hand side, or a number is missing.');
  }

  const root = parseSum();
  if (pos < tokens.length) throw new SeriesError('Part of the formula could not be read. Check the symbols near the end.');
  return root;
}

/**
 * Rewrites a formula in n as the same formula in x, so the Calculus engine (which uses x) can read it.
 * Returns null when the formula uses something that engine does not support, such as a factorial.
 */
export function toCalculusSource(source: string): string | null {
  if (source.includes('!')) return null;
  const normalized = normalize(source.trim());
  let out = '';
  let pos = 0;
  while (pos < normalized.length) {
    const rest = normalized.slice(pos);
    if (/^[a-z]/.test(rest)) {
      const word = WORDS.find((candidate) => rest.startsWith(candidate));
      if (word) {
        out += word;
        pos += word.length;
      } else {
        out += rest[0] === 'n' ? 'x' : rest[0];
        pos += 1;
      }
    } else {
      out += rest[0];
      pos += 1;
    }
  }
  return out;
}
