import type { Rational } from './rational';

export type AngleMode = 'deg' | 'rad';

export interface EvalOptions {
  angle: AngleMode;
  ans?: number;
  memory?: number;
}

export type BinaryOperator = '+' | '-' | '*' | '/' | '^';
export type PostfixOperator = '!' | '%';

export type Node =
  | { type: 'number'; value: number; exact: Rational | null }
  | { type: 'constant'; name: string }
  | { type: 'unary'; op: '-'; arg: Node }
  | { type: 'binary'; op: BinaryOperator; left: Node; right: Node }
  | { type: 'postfix'; op: PostfixOperator; arg: Node }
  | { type: 'call'; name: string; args: Node[] };
