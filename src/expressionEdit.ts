const MAX_EXPRESSION_LENGTH = 200;
const UNARY_CONTEXT = /[+\-*/^(,]$/;

function matchingOpenIndex(expression: string): number {
  let depth = 0;
  for (let i = expression.length - 1; i >= 0; i--) {
    if (expression[i] === ')') depth += 1;
    else if (expression[i] === '(') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function lastOperandStart(expression: string): number | null {
  const core = expression.replace(/[!%]+$/, '');
  if (core === '') return null;

  if (core.endsWith(')')) {
    const open = matchingOpenIndex(core);
    if (open < 0) return null;
    const name = /[a-zA-Z][a-zA-Z0-9]*$/.exec(core.slice(0, open));
    return name ? open - name[0].length : open;
  }

  const number = /(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?$/.exec(core);
  if (number) return number.index;

  const name = /[a-zA-Z][a-zA-Z0-9]*$/.exec(core);
  return name ? name.index : null;
}

export function toggleSign(expression: string): string {
  const start = lastOperandStart(expression);
  if (start === null) return `${expression}-`;

  const before = expression.slice(0, start);
  const after = expression.slice(start);
  const beforeMinus = before.slice(0, -1);
  if (before.endsWith('-') && (beforeMinus === '' || UNARY_CONTEXT.test(beforeMinus))) {
    return beforeMinus + after;
  }
  return `${before}-${after}`;
}

export function normalizeTypedExpression(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/[^0-9a-zA-Z.+\-*/^%!(),\s]/g, '')
    .slice(0, MAX_EXPRESSION_LENGTH);
}
