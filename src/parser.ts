import { createRational, type Rational } from '@/math/rational';
import { AlgebraError } from './errors';
import {
  addPoly,
  constantPoly,
  isZeroPoly,
  mulPoly,
  must,
  negPoly,
  ONE,
  powPoly,
  subPoly,
  variablePoly,
  variablesOf,
  ZERO,
  type Poly,
} from './polynomial';
import { simplifyRatio, type RatioExpr } from './ratio';

const UNSUPPORTED_NAMES = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
  'sqrt', 'cbrt', 'root', 'ln', 'log', 'exp', 'abs', 'pi',
]);

const MAX_POWER = 100;

type Token =
  | { type: 'num'; text: string }
  | { type: 'id'; text: string }
  | { type: 'op'; text: string };

function tokenize(source: string): Token[] {
  const normalized = source.replace(/×|·/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  const tokens: Token[] = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const numberMatch = /^(\d+\.?\d*|\.\d+)/.exec(normalized.slice(i));
    if (numberMatch) {
      tokens.push({ type: 'num', text: numberMatch[1] });
      i += numberMatch[1].length;
      continue;
    }
    const wordMatch = /^[a-zA-Z]+/.exec(normalized.slice(i));
    if (wordMatch) {
      const word = wordMatch[0].toLowerCase();
      if (UNSUPPORTED_NAMES.has(word)) {
        throw new AlgebraError(`"${word}" is not supported in algebra yet`, 'unsupported');
      }
      for (const letter of word) tokens.push({ type: 'id', text: letter });
      i += wordMatch[0].length;
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ type: 'op', text: ch });
      i++;
      continue;
    }
    if (ch === '√') throw new AlgebraError('Square roots are not supported in algebra yet', 'unsupported');
    throw new AlgebraError(`Unexpected symbol "${ch}"`, 'syntax');
  }
  return tokens;
}

function constantRatio(value: Rational): RatioExpr {
  return { num: constantPoly(value), den: constantPoly(ONE) };
}

function parseNumber(text: string): Rational {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(text);
  if (!match) throw new AlgebraError(`"${text}" is not a valid number`, 'syntax');
  const fraction = match[2] ?? '';
  return must(createRational(BigInt((match[1] ?? '') + fraction || '0'), 10n ** BigInt(fraction.length)));
}

class Parser {
  private pos = 0;

  constructor(private readonly tokens: Token[], private readonly source: string) {}

  parse(): RatioExpr {
    if (this.tokens.length === 0) throw new AlgebraError('Enter an expression to work with', 'syntax');
    const result = this.sum();
    if (this.pos < this.tokens.length) {
      const token = this.tokens[this.pos];
      throw new AlgebraError(
        token.type === 'op' && token.text === ')' ? 'Unmatched closing parenthesis' : `Unexpected "${token.text}" in "${this.source}"`,
        'syntax'
      );
    }
    return result;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private isOp(text: string): boolean {
    const token = this.peek();
    return token?.type === 'op' && token.text === text;
  }

  private sum(): RatioExpr {
    let left = this.product();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.tokens[this.pos++].text;
      const right = this.product();
      left = op === '+' ? addRatio(left, right) : subRatio(left, right);
    }
    return left;
  }

  private product(): RatioExpr {
    let left = this.unary();
    for (;;) {
      if (this.isOp('*')) {
        this.pos++;
        left = mulRatio(left, this.unary());
      } else if (this.isOp('/')) {
        this.pos++;
        left = divRatio(left, this.unary());
      } else if (this.startsOperand()) {
        left = mulRatio(left, this.unary());
      } else {
        return left;
      }
    }
  }

  private startsOperand(): boolean {
    const token = this.peek();
    return token?.type === 'num' || token?.type === 'id' || (token?.type === 'op' && token.text === '(');
  }

  private unary(): RatioExpr {
    if (this.isOp('-')) {
      this.pos++;
      const inner = this.unary();
      return { num: negPoly(inner.num), den: inner.den };
    }
    if (this.isOp('+')) {
      this.pos++;
      return this.unary();
    }
    return this.power();
  }

  private power(): RatioExpr {
    const base = this.primary();
    if (!this.isOp('^')) return base;
    this.pos++;
    const exponent = this.exponent();
    return powRatio(base, exponent);
  }

  private exponent(): number {
    let sign = 1;
    if (this.isOp('-')) {
      sign = -1;
      this.pos++;
    }
    const value = this.primary();
    if (value.den.terms.length !== 1 || !isConstantRatio(value)) {
      throw new AlgebraError('Exponents must be whole numbers', 'unsupported');
    }
    const number = value.num.terms[0]?.coef ?? ZERO;
    if (number.denominator !== 1n) throw new AlgebraError('Exponents must be whole numbers', 'unsupported');
    const exact = Number(number.numerator) * sign;
    if (Math.abs(exact) > MAX_POWER) throw new AlgebraError(`Exponents above ${MAX_POWER} are not supported`, 'unsupported');
    return exact;
  }

  private primary(): RatioExpr {
    const token = this.peek();
    if (!token) throw new AlgebraError(`Expression is incomplete in "${this.source}"`, 'syntax');
    this.pos++;
    if (token.type === 'num') return constantRatio(parseNumber(token.text));
    if (token.type === 'id') return { num: variablePoly(token.text), den: constantPoly(ONE) };
    if (token.text === '(') {
      const inner = this.sum();
      if (!this.isOp(')')) throw new AlgebraError('Missing closing parenthesis', 'syntax');
      this.pos++;
      return inner;
    }
    throw new AlgebraError(`"${token.text}" needs a number or variable before or after it`, 'syntax');
  }
}

function isConstantRatio(value: RatioExpr): boolean {
  return variablesOf(value.num).length === 0 && variablesOf(value.den).length === 0;
}

function addRatio(a: RatioExpr, b: RatioExpr): RatioExpr {
  return simplifyRatio({
    num: addPoly(mulPoly(a.num, b.den), mulPoly(b.num, a.den)),
    den: mulPoly(a.den, b.den),
  });
}

function subRatio(a: RatioExpr, b: RatioExpr): RatioExpr {
  return simplifyRatio({
    num: subPoly(mulPoly(a.num, b.den), mulPoly(b.num, a.den)),
    den: mulPoly(a.den, b.den),
  });
}

function mulRatio(a: RatioExpr, b: RatioExpr): RatioExpr {
  return simplifyRatio({ num: mulPoly(a.num, b.num), den: mulPoly(a.den, b.den) });
}

function divRatio(a: RatioExpr, b: RatioExpr): RatioExpr {
  if (isZeroPoly(b.num)) throw new AlgebraError('Division by zero', 'domain');
  return simplifyRatio({ num: mulPoly(a.num, b.den), den: mulPoly(a.den, b.num) });
}

function powRatio(base: RatioExpr, exponent: number): RatioExpr {
  if (exponent >= 0) {
    return simplifyRatio({ num: powPoly(base.num, exponent), den: powPoly(base.den, exponent) });
  }
  if (isZeroPoly(base.num)) throw new AlgebraError('Division by zero', 'domain');
  return simplifyRatio({ num: powPoly(base.den, -exponent), den: powPoly(base.num, -exponent) });
}

export function parseAlgebra(source: string): RatioExpr {
  return new Parser(tokenize(source), source).parse();
}

export function parsePolynomial(source: string): Poly {
  const ratio = parseAlgebra(source);
  if (variablesOf(ratio.den).length > 0) {
    throw new AlgebraError('This operation needs an expression without a variable denominator', 'unsupported');
  }
  const divisor = ratio.den.terms[0]?.coef ?? ONE;
  return mulPoly(ratio.num, constantPoly({ numerator: divisor.denominator, denominator: divisor.numerator }));
}
