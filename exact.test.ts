import { describe, expect, it } from 'vitest';
import { evaluateDetailed, formatRational, type Evaluated } from '@/math';

const deg = { angle: 'deg' } as const;

function exactOf(expression: string): string | null {
  const result: Evaluated = evaluateDetailed(expression, deg);
  return result.exact ? formatRational(result.exact) : null;
}

describe('exact rational results', () => {
  it.each([
    ['1/3', '1/3'],
    ['22/7', '22/7'],
    ['1/3+1/6', '1/2'],
    ['0.1+0.2', '3/10'],
    ['0.1*3', '3/10'],
    ['2^-2', '1/4'],
    ['(-2)^3', '-8'],
    ['(1/3)*3', '1'],
    ['1.5E3', '1500'],
    ['2E-3', '1/500'],
    ['5!', '120'],
    ['4!^2', '576'],
    ['-(3/4)', '-3/4'],
    ['1/-4', '-1/4'],
    ['6/4', '3/2'],
    ['0/5', '0'],
  ])('%s is exactly %s', (expression, expected) => {
    expect(exactOf(expression)).toBe(expected);
  });

  it.each(['sin(30)', '2^0.5', 'sqrt(4)', 'ans', 'pi', 'e*2', 'log(100)'])(
    '%s has no exact form',
    (expression) => {
      expect(evaluateDetailed(expression, { angle: 'deg', ans: 4, memory: 0 }).exact).toBeNull();
    }
  );

  it('reports the decimal value alongside the exact fraction', () => {
    const result = evaluateDetailed('1/3', deg);
    expect(result.value).toBeCloseTo(1 / 3, 15);
    expect(formatRational(result.exact!)).toBe('1/3');
  });

  it('keeps exact results for large integers within the size limit', () => {
    expect(exactOf('2^100')).toBe('1267650600228229401496703205376');
    expect(evaluateDetailed('170!', deg).exact).not.toBeNull();
  });
  it('drops the exact form when the value grows beyond the size limit', () => {
    expect(evaluateDetailed('2^1000', deg).exact).toBeNull();
    expect(evaluateDetailed('2^1000', deg).value).toBeGreaterThan(1e300);
  });
});

describe('percentages', () => {
  it.each([
    ['50%', 0.5],
    ['12.5%', 0.125],
    ['200*10%', 20],
    ['200+10%', 220],
    ['200-10%', 180],
    ['80+25%', 100],
    ['2+3%', 2.06],
    ['(200+10)%', 2.1],
    ['200%', 2],
  ])('%s = %s', (expression, expected) => {
    expect(evaluateDetailed(expression, deg).value).toBeCloseTo(expected, 12);
  });

  it('keeps percentages exact', () => {
    expect(exactOf('200+10%')).toBe('220');
    expect(exactOf('50%')).toBe('1/2');
  });
});

describe('memory constant', () => {
  it('uses the stored memory value in expressions', () => {
    expect(evaluateDetailed('mem+1', { angle: 'deg', memory: 4 }).value).toBe(5);
    expect(evaluateDetailed('mem', { angle: 'deg' }).value).toBe(0);
  });
});
