import { MathError } from './errors';
import { factorial, FUNCTIONS } from './functions';
import { parse } from './parser';
import {
  addRational,
  createRational,
  divideRational,
  factorialRational,
  multiplyRational,
  negateRational,
  powerRational,
  subtractRational,
  type Rational,
} from './rational';
import type { BinaryOperator, EvalOptions, Node } from './types';

export interface Evaluated {
  value: number;
  exact: Rational | null;
}

export function evaluate(input: string, options: EvalOptions): number {
  return evaluateDetailed(input, options).value;
}

export function evaluateDetailed(input: string, options: EvalOptions): Evaluated {
  return evaluateNode(parse(input), options);
}

function checkFinite(value: number): number {
  if (Number.isNaN(value)) throw new MathError('The result is undefined for these inputs', 'domain');
  if (!Number.isFinite(value)) throw new MathError('The result is too large to represent', 'arithmetic');
  return value;
}

function power(base: number, exponent: number): number {
  if (base === 0 && exponent < 0) {
    throw new MathError('Division by zero: zero raised to a negative power', 'arithmetic');
  }
  if (base < 0 && !Number.isInteger(exponent)) {
    throw new MathError('Complex result: a negative base with a fractional exponent is not a real value', 'domain');
  }
  return checkFinite(Math.pow(base, exponent));
}

function applyBinary(op: BinaryOperator, left: number, right: number): number {
  switch (op) {
    case '+':
      return checkFinite(left + right);
    case '-':
      return checkFinite(left - right);
    case '*':
      return checkFinite(left * right);
    case '/':
      if (right === 0) throw new MathError('Division by zero', 'arithmetic');
      return checkFinite(left / right);
    case '^':
      return power(left, right);
  }
}

function applyExact(op: BinaryOperator, left: Rational | null, right: Rational | null): Rational | null {
  if (!left || !right) return null;
  switch (op) {
    case '+':
      return addRational(left, right);
    case '-':
      return subtractRational(left, right);
    case '*':
      return multiplyRational(left, right);
    case '/':
      return divideRational(left, right);
    case '^':
      return right.denominator === 1n ? powerRational(left, Number(right.numerator)) : null;
  }
}

function constantValue(name: string, options: EvalOptions): number {
  switch (name) {
    case 'pi':
      return Math.PI;
    case 'e':
      return Math.E;
    case 'mem':
      return options.memory ?? 0;
    default:
      if (options.ans === undefined) {
        throw new MathError('There is no previous result to use as Ans yet', 'syntax');
      }
      return options.ans;
  }
}

function evaluateNode(node: Node, options: EvalOptions): Evaluated {
  switch (node.type) {
    case 'number':
      return { value: node.value, exact: node.exact };
    case 'constant':
      return { value: constantValue(node.name, options), exact: null };
    case 'unary': {
      const arg = evaluateNode(node.arg, options);
      return { value: -arg.value, exact: arg.exact ? negateRational(arg.exact) : null };
    }
    case 'binary': {
      const left = evaluateNode(node.left, options);
      const right = evaluateNode(node.right, options);
      return {
        value: applyBinary(node.op, left.value, right.value),
        exact: applyExact(node.op, left.exact, right.exact),
      };
    }
    case 'postfix': {
      const arg = evaluateNode(node.arg, options);
      if (node.op === '!') {
        const isExactInteger = arg.exact !== null && arg.exact.denominator === 1n && arg.exact.numerator >= 0n;
        return {
          value: factorial(arg.value),
          exact: isExactInteger && arg.exact ? factorialRational(Number(arg.exact.numerator)) : null,
        };
      }
      return {
        value: checkFinite(arg.value / 100),
        exact: arg.exact ? createRational(arg.exact.numerator, arg.exact.denominator * 100n) : null,
      };
    }
    case 'call': {
      const definition = FUNCTIONS.get(node.name);
      if (!definition) throw new MathError(`Unknown function "${node.name}"`, 'syntax');
      const args = node.args.map((arg) => evaluateNode(arg, options).value);
      return { value: checkFinite(definition.call(args, options.angle)), exact: null };
    }
  }
}
