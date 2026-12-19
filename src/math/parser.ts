import { MathError } from './errors';
import { CONSTANT_NAMES, FUNCTIONS } from './functions';
import { createRational, decimalLiteralToRational, type Rational } from './rational';
import { tokenize, type Token } from './tokenizer';
import type { BinaryOperator, Node } from './types';

const BINARY_POWER: Record<BinaryOperator, { left: number; right: number }> = {
  '+': { left: 10, right: 10 },
  '-': { left: 10, right: 10 },
  '*': { left: 20, right: 20 },
  '/': { left: 20, right: 20 },
  '^': { left: 40, right: 39 },
};
const IMPLICIT_MULTIPLICATION_POWER = 20;
const UNARY_POWER = 25;
const POSTFIX_POWER = 50;

function isBinaryOperator(op: string): op is BinaryOperator {
  return op in BINARY_POWER;
}

function startsOperand(token: Token): boolean {
  return token.type === 'number' || token.type === 'identifier' || token.type === 'lparen';
}

const incomplete = () => new MathError('Expression is incomplete', 'syntax');

const numberNode = (value: number, exact: Rational | null): Node => ({ type: 'number', value, exact });

// `a + b%` means a + a·b/100 (and `a - b%` means a - a·b/100), matching everyday calculator usage.
function percentChange(base: Node, op: '+' | '-', percent: Node): Node {
  const fraction: Node = { type: 'binary', op: '/', left: percent, right: numberNode(100, createRational(100n)) };
  const factor: Node = {
    type: 'binary',
    op,
    left: numberNode(1, createRational(1n)),
    right: fraction,
  };
  return { type: 'binary', op: '*', left: base, right: factor };
}

export function parse(input: string): Node {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new MathError('Enter an expression to evaluate', 'syntax');

  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const advance = (): Token => {
    const token = tokens[pos];
    if (!token) throw incomplete();
    pos += 1;
    return token;
  };

  function parseExpression(minPower: number): Node {
    let left = parsePrefix();

    for (;;) {
      const token = peek();
      if (!token) break;

      if (token.type === 'operator' && (token.op === '!' || token.op === '%')) {
        if (POSTFIX_POWER <= minPower) break;
        pos += 1;
        left = { type: 'postfix', op: token.op, arg: left };
        continue;
      }

      if (token.type === 'operator' && isBinaryOperator(token.op)) {
        const power = BINARY_POWER[token.op];
        if (power.left <= minPower) break;
        pos += 1;
        const op = token.op;
        const right = parseExpression(power.right);
        left =
          (op === '+' || op === '-') && right.type === 'postfix' && right.op === '%'
            ? percentChange(left, op, right.arg)
            : { type: 'binary', op, left, right };
        continue;
      }

      if (startsOperand(token)) {
        if (IMPLICIT_MULTIPLICATION_POWER <= minPower) break;
        left = {
          type: 'binary',
          op: '*',
          left,
          right: parseExpression(IMPLICIT_MULTIPLICATION_POWER),
        };
        continue;
      }

      break;
    }

    return left;
  }

  function parsePrefix(): Node {
    const token = advance();

    switch (token.type) {
      case 'number':
        return numberNode(token.value, decimalLiteralToRational(token.literal));
      case 'identifier':
        return parseIdentifier(token.name);
      case 'lparen': {
        const inner = parseExpression(0);
        if (peek()?.type !== 'rparen') throw new MathError('Missing closing parenthesis', 'syntax');
        pos += 1;
        return inner;
      }
      case 'operator':
        if (token.op === '-' || token.op === '+') {
          const arg = parseExpression(UNARY_POWER);
          return token.op === '-' ? { type: 'unary', op: '-', arg } : arg;
        }
        throw new MathError(`"${token.op}" needs a number before it`, 'syntax');
      default:
        throw new MathError('Unexpected symbol in expression', 'syntax');
    }
  }

  function parseIdentifier(name: string): Node {
    if (peek()?.type === 'lparen') {
      const definition = FUNCTIONS.get(name);
      if (!definition) throw new MathError(`Unknown function "${name}"`, 'syntax');
      pos += 1;

      const args: Node[] = [];
      if (peek()?.type === 'rparen') {
        pos += 1;
      } else {
        for (;;) {
          args.push(parseExpression(0));
          const separator = advance();
          if (separator.type === 'rparen') break;
          if (separator.type !== 'comma') throw new MathError('Missing closing parenthesis', 'syntax');
        }
      }

      if (args.length < definition.minArgs || args.length > definition.maxArgs) {
        throw new MathError(`${name} expects ${definition.minArgs === definition.maxArgs ? definition.minArgs : `${definition.minArgs} to ${definition.maxArgs}`} input(s)`, 'syntax');
      }
      return { type: 'call', name, args };
    }

    if (CONSTANT_NAMES.has(name)) return { type: 'constant', name };
    if (FUNCTIONS.has(name)) throw new MathError(`"${name}" needs parentheses, such as ${name}(x)`, 'syntax');
    throw new MathError(`Unknown name "${name}"`, 'syntax');
  }

  const ast = parseExpression(0);
  if (pos < tokens.length) {
    const leftover = tokens[pos];
    throw new MathError(
      leftover.type === 'rparen' ? 'Unmatched closing parenthesis' : 'Unexpected symbol in expression',
      'syntax'
    );
  }
  return ast;
}

export function autoCloseParentheses(input: string): string {
  let depth = 0;
  for (const ch of input) {
    if (ch === '(') depth += 1;
    else if (ch === ')' && depth > 0) depth -= 1;
  }
  return input + ')'.repeat(depth);
}
