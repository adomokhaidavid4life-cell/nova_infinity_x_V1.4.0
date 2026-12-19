import { describe, expect, it } from 'vitest';
import { normalizeTypedExpression, toggleSign } from './expressionEdit';

describe('toggleSign', () => {
  it.each([
    ['', '-'],
    ['5', '-5'],
    ['-5', '5'],
    ['2+3', '2+-3'],
    ['2-3', '2--3'],
    ['2--3', '2-3'],
    ['2*-3', '2*3'],
    ['2^3', '2^-3'],
    ['(', '(-'],
    ['2+', '2+-'],
    ['2+5!', '2+-5!'],
    ['2+5%', '2+-5%'],
    ['sin(30)', '-sin(30)'],
    ['-sin(30)', 'sin(30)'],
    ['3*(1+2)', '3*-(1+2)'],
    ['log2(8)', '-log2(8)'],
    ['2E3', '-2E3'],
    ['ans', '-ans'],
  ])('turns %s into %s', (input, expected) => {
    expect(toggleSign(input)).toBe(expected);
  });
});

describe('normalizeTypedExpression', () => {
  it('maps typed symbols to calculator operators', () => {
    expect(normalizeTypedExpression('2×3÷4−1+π')).toBe('2*3/4-1+pi');
    expect(normalizeTypedExpression('√16')).toBe('sqrt16');
  });

  it('drops characters that are not part of the calculator language', () => {
    expect(normalizeTypedExpression('2 + 3 <script>')).toBe('2 + 3 script');
    expect(normalizeTypedExpression('a=b;')).toBe('ab');
  });
});
