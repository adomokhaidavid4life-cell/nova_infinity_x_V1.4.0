import { MathError } from './errors';

export type Token =
  | { type: 'number'; value: number; literal: string }
  | { type: 'identifier'; name: string }
  | { type: 'operator'; op: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

const NUMBER_PATTERN = /(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/y;
const IDENTIFIER_PATTERN = /[a-zA-Z][a-zA-Z0-9]*/y;
const SCIENTIFIC_EXPONENT_MARKER = /^E\d*$/;
const OPERATOR_CHARS = '+-*/^%!';

export function tokenize(input: string): Token[] {
  const source = input
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt');

  const tokens: Token[] = [];
  let pos = 0;

  while (pos < source.length) {
    const ch = source[pos];

    if (/\s/.test(ch)) {
      pos += 1;
      continue;
    }

    if (/\d/.test(ch) || (ch === '.' && /\d/.test(source[pos + 1] ?? ''))) {
      NUMBER_PATTERN.lastIndex = pos;
      const match = NUMBER_PATTERN.exec(source);
      if (!match) throw new MathError(`Invalid number near "${source.slice(pos, pos + 6)}"`, 'syntax');
      const end = pos + match[0].length;
      if (source[end] === '.') throw new MathError('A number cannot contain two decimal points', 'syntax');
      const value = Number(match[0]);
      if (!Number.isFinite(value)) throw new MathError('This number is too large to represent', 'arithmetic');
      tokens.push({ type: 'number', value, literal: match[0] });
      pos = end;
      continue;
    }

    IDENTIFIER_PATTERN.lastIndex = pos;
    const identifier = IDENTIFIER_PATTERN.exec(source);
    if (identifier) {
      if (SCIENTIFIC_EXPONENT_MARKER.test(identifier[0])) {
        throw new MathError('Scientific notation needs digits before and after E, such as 2E3', 'syntax');
      }
      tokens.push({ type: 'identifier', name: identifier[0].toLowerCase() });
      pos += identifier[0].length;
      continue;
    }

    if (OPERATOR_CHARS.includes(ch)) {
      tokens.push({ type: 'operator', op: ch });
    } else if (ch === '(') {
      tokens.push({ type: 'lparen' });
    } else if (ch === ')') {
      tokens.push({ type: 'rparen' });
    } else if (ch === ',') {
      tokens.push({ type: 'comma' });
    } else {
      throw new MathError(`Unexpected character "${ch}"`, 'syntax');
    }
    pos += 1;
  }

  return tokens;
}
