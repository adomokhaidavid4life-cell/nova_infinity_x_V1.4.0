import { describe, expect, it } from 'vitest';
import { CalculusError } from '@/calculus/errors';
import { compileGraphExpression } from './functions';

describe('compileGraphExpression', () => {
  it('evaluates a typed function', () => {
    expect(compileGraphExpression('x^2 - 1').evaluate(3)).toBe(8);
  });

  it('accepts an optional y = prefix', () => {
    const compiled = compileGraphExpression('y = 2x + 1');
    expect(compiled.source).toBe('2x + 1');
    expect(compiled.evaluate(2)).toBe(5);
  });

  it('reports an empty entry as a syntax error', () => {
    expect(() => compileGraphExpression('   ')).toThrow(CalculusError);
  });

  it('reports an unfinished expression as a syntax error', () => {
    expect(() => compileGraphExpression('sin(x')).toThrow(CalculusError);
  });

  it('returns NaN outside the domain of the function', () => {
    expect(Number.isNaN(compileGraphExpression('ln(x)').evaluate(-1))).toBe(true);
    expect(Number.isNaN(compileGraphExpression('sqrt(x)').evaluate(-1))).toBe(true);
  });
});
