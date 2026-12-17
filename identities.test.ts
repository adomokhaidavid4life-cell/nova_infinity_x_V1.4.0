import { describe, expect, it } from 'vitest';
import { evaluate, MathError, type AngleMode } from '@/math';

const DEG: AngleMode = 'deg';
const RAD: AngleMode = 'rad';
const calc = (expression: string, angle: AngleMode = DEG) => evaluate(expression, { angle });
const expectError = (expression: string, pattern: RegExp, angle: AngleMode = DEG) => {
  expect(() => calc(expression, angle)).toThrow(MathError);
  expect(() => calc(expression, angle)).toThrow(pattern);
};

const DEGREE_SAMPLES = [0, 17, 45, 73.5, 120, 200, 310, -35];
const RADIAN_SAMPLES = [-2.5, -0.7, 0.4, 1.1, 2.9, 4];

describe('angle modes', () => {
  it('reads the same number as degrees or radians depending on the mode', () => {
    expect(calc('sin(30)', DEG)).toBeCloseTo(0.5, 12);
    expect(calc('sin(pi/6)', RAD)).toBeCloseTo(0.5, 12);
    expect(calc('sin(30)', RAD)).toBeCloseTo(Math.sin(30), 12);
    expect(calc('sin(30)', DEG)).not.toBeCloseTo(calc('sin(30)', RAD), 3);
  });

  it('returns exact values at quarter turns in degree mode', () => {
    expect(calc('sin(90)')).toBe(1);
    expect(calc('sin(180)')).toBe(0);
    expect(calc('cos(90)')).toBe(0);
    expect(calc('cos(-180)')).toBe(-1);
    expect(calc('tan(180)')).toBe(0);
  });

  it('returns angles in the active unit for inverse trig functions', () => {
    expect(calc('asin(0.5)', DEG)).toBeCloseTo(30, 10);
    expect(calc('asin(0.5)', RAD)).toBeCloseTo(Math.PI / 6, 12);
    expect(calc('acos(0)', DEG)).toBeCloseTo(90, 10);
    expect(calc('atan(1)', DEG)).toBeCloseTo(45, 10);
    expect(calc('atan(1)', RAD)).toBeCloseTo(Math.PI / 4, 12);
  });

  it('treats hyperbolic functions as unit-free', () => {
    expect(calc('sinh(1)', DEG)).toBe(calc('sinh(1)', RAD));
    expect(calc('acosh(2)', DEG)).toBe(calc('acosh(2)', RAD));
  });
});

describe('trigonometric identities', () => {
  for (const x of DEGREE_SAMPLES) {
    it(`sin²+cos²=1, tan=sin/cos and sin(2x)=2sin·cos at ${x} degrees`, () => {
      expect(calc(`sin(${x})^2+cos(${x})^2`)).toBeCloseTo(1, 12);
      expect(calc(`tan(${x})`)).toBeCloseTo(calc(`sin(${x})/cos(${x})`), 9);
      expect(calc(`sin(2*${x})`)).toBeCloseTo(2 * calc(`sin(${x})`) * calc(`cos(${x})`), 12);
    });
  }

  it('satisfies complementary angle identities in degrees', () => {
    expect(calc('cos(20)')).toBeCloseTo(calc('sin(70)'), 12);
    expect(calc('sin(-40)')).toBeCloseTo(-calc('sin(40)'), 12);
    expect(calc('cos(-40)')).toBeCloseTo(calc('cos(40)'), 12);
  });

  for (const x of RADIAN_SAMPLES) {
    it(`sin²+cos²=1 and tan=sin/cos at ${x} radians`, () => {
      expect(calc(`sin(${x})^2+cos(${x})^2`, RAD)).toBeCloseTo(1, 12);
      expect(calc(`tan(${x})`, RAD)).toBeCloseTo(calc(`sin(${x})/cos(${x})`, RAD), 9);
    });
  }
});

describe('inverse trigonometric functions', () => {
  for (const s of [-1, -0.5, 0, 0.25, 0.8, 1]) {
    it(`sin(asin(${s})) and cos(acos(${s})) return ${s}`, () => {
      expect(calc(`sin(asin(${s}))`)).toBeCloseTo(s, 12);
      expect(calc(`cos(acos(${s}))`)).toBeCloseTo(s, 12);
      expect(calc(`sin(asin(${s}))`, RAD)).toBeCloseTo(s, 12);
    });
  }

  for (const x of [-80, -30, 0, 15, 60, 89]) {
    it(`asin(sin(${x})) returns ${x} degrees on the principal branch`, () => {
      expect(calc(`asin(sin(${x}))`)).toBeCloseTo(x, 8);
    });
  }

  for (const x of [0, 20, 90, 135, 179]) {
    it(`acos(cos(${x})) returns ${x} degrees on the principal branch`, () => {
      expect(calc(`acos(cos(${x}))`)).toBeCloseTo(x, 8);
    });
  }

  for (const x of [-80, -10, 0, 33, 75]) {
    it(`atan(tan(${x})) returns ${x} degrees`, () => {
      expect(calc(`atan(tan(${x}))`)).toBeCloseTo(x, 8);
    });
  }

  for (const x of [-1000, -2.5, 0, 0.3, 42]) {
    it(`tan(atan(${x})) returns ${x}`, () => {
      expect(calc(`tan(atan(${x}))`, RAD)).toBeCloseTo(x, 6);
    });
  }

  it('rejects inputs outside the inverse sine and cosine domains', () => {
    expectError('asin(1.0001)', /between -1 and 1/);
    expectError('acos(-1.5)', /between -1 and 1/, RAD);
  });
});

describe('hyperbolic functions', () => {
  for (const x of [-3, -0.5, 0, 0.7, 2.5]) {
    it(`cosh²−sinh²=1 and tanh=sinh/cosh at ${x}`, () => {
      expect(calc(`cosh(${x})^2-sinh(${x})^2`)).toBeCloseTo(1, 9);
      expect(calc(`tanh(${x})`)).toBeCloseTo(calc(`sinh(${x})/cosh(${x})`), 12);
    });
  }

  it('satisfies cosh(x)+sinh(x)=e^x and the logarithmic forms of the inverses', () => {
    expect(calc('cosh(1.3)+sinh(1.3)')).toBeCloseTo(Math.exp(1.3), 12);
    expect(calc('asinh(2)')).toBeCloseTo(Math.log(2 + Math.sqrt(5)), 12);
    expect(calc('atanh(0.5)')).toBeCloseTo(0.5 * Math.log(3), 12);
  });

  for (const x of [-5, -0.1, 0, 3, 10]) {
    it(`sinh(asinh(${x})) returns ${x}`, () => {
      expect(calc(`sinh(asinh(${x}))`)).toBeCloseTo(x, 9);
    });
  }

  for (const x of [1, 1.5, 4, 20]) {
    it(`cosh(acosh(${x})) returns ${x}`, () => {
      expect(calc(`cosh(acosh(${x}))`)).toBeCloseTo(x, 9);
    });
  }

  for (const x of [-0.99, -0.3, 0, 0.5, 0.9]) {
    it(`tanh(atanh(${x})) returns ${x}`, () => {
      expect(calc(`tanh(atanh(${x}))`)).toBeCloseTo(x, 9);
    });
  }

  it('handles edge values and saturation', () => {
    expect(calc('sinh(0)')).toBe(0);
    expect(calc('cosh(0)')).toBe(1);
    expect(calc('acosh(1)')).toBe(0);
    expect(calc('tanh(1000)')).toBe(1);
  });

  it('rejects domains outside acosh and atanh', () => {
    expectError('acosh(0.5)', /acosh needs an input between 1 and Infinity/);
    expectError('atanh(1)', /strictly between -1 and 1/);
    expectError('atanh(-1)', /strictly between -1 and 1/);
    expectError('atanh(1.5)', /strictly between -1 and 1/);
  });

  it('reports overflow for sinh of a very large input', () => {
    expectError('sinh(1000)', /too large/);
  });
});

describe('roots and powers', () => {
  it('evaluates square and cube roots, including negative cube roots', () => {
    expect(calc('sqrt(144)')).toBe(12);
    expect(calc('sqrt(0)')).toBe(0);
    expect(calc('cbrt(27)')).toBeCloseTo(3, 12);
    expect(calc('cbrt(-8)')).toBeCloseTo(-2, 12);
  });

  it('evaluates nth roots with the index first', () => {
    expect(calc('root(3, -27)')).toBeCloseTo(-3, 12);
    expect(calc('root(4, 81)')).toBeCloseTo(3, 12);
    expect(calc('root(5, 32)')).toBeCloseTo(2, 12);
  });

  it('rejects roots with no real value', () => {
    expectError('sqrt(-4)', /real value/);
    expectError('root(2, -4)', /not a real value/);
    expectError('root(0, 4)', /order 0 is undefined/);
  });

  it('evaluates squares, cubes and arbitrary powers, right-associatively', () => {
    expect(calc('3^3')).toBe(27);
    expect(calc('2^10')).toBe(1024);
    expect(calc('8^(1/3)')).toBeCloseTo(2, 12);
    expect(calc('2^3^2')).toBe(512);
    expect(calc('2^-2')).toBe(0.25);
  });

  it('rejects undefined powers', () => {
    expectError('0^-1', /zero raised to a negative power/);
    expectError('(-8)^(1/3)', /Complex result/);
  });
});

describe('logarithms', () => {
  it('computes base 10, natural and base 2 logarithms', () => {
    expect(calc('log(1000)')).toBeCloseTo(3, 12);
    expect(calc('log(0.001)')).toBeCloseTo(-3, 12);
    expect(calc('ln(1)')).toBe(0);
    expect(calc('ln(e)')).toBeCloseTo(1, 12);
    expect(calc('ln(e^2)')).toBeCloseTo(2, 12);
    expect(calc('log2(1024)')).toBeCloseTo(10, 12);
  });

  it('supports arbitrary bases', () => {
    expect(calc('log(8, 2)')).toBeCloseTo(3, 12);
    expect(calc('log(81, 3)')).toBeCloseTo(4, 12);
    expect(calc('log(7, 5)')).toBeCloseTo(Math.log(7) / Math.log(5), 12);
  });

  it('inverts exponentials', () => {
    expect(calc('exp(ln(7))')).toBeCloseTo(7, 9);
    expect(calc('10^log(250)')).toBeCloseTo(250, 9);
  });

  it('rejects non-positive arguments and invalid bases', () => {
    expectError('log(0)', /positive input/);
    expectError('ln(-5)', /positive input/);
    expectError('log(4, 1)', /not 1/);
    expectError('log(4, 0)', /positive and not 1/);
  });
});

describe('factorials and combinatorics', () => {
  it('computes factorials of non-negative integers', () => {
    expect(calc('0!')).toBe(1);
    expect(calc('1!')).toBe(1);
    expect(calc('5!')).toBe(120);
    expect(calc('10!')).toBe(3628800);
    expect(calc('3!+2!')).toBe(8);
    expect(calc('(2+3)!')).toBe(120);
    expect(calc('2*3!')).toBe(12);
    expect(calc('4!^2')).toBe(576);
    expect(calc('170!')).toBeGreaterThan(1e300);
  });

  it('rejects factorials outside the defined range', () => {
    expectError('171!', /too large/);
    expectError('(-1)!', /non-negative integers/);
    expectError('2.5!', /non-negative integers/);
  });

  it('computes permutations and combinations', () => {
    expect(calc('nCr(5, 2)')).toBe(10);
    expect(calc('nPr(5, 2)')).toBe(20);
    expect(calc('nCr(10, 0)')).toBe(1);
    expectError('nCr(3, 5)', /0 ≤ k ≤ n/);
    expectError('nPr(4.5, 2)', /must be an integer/);
  });
});

describe('negatives, precedence and nesting', () => {
  it.each([
    ['-2^2', -4],
    ['(-2)^2', 4],
    ['--2', 2],
    ['2--3', 5],
    ['2+-3', -1],
    ['-2*-3', 6],
    ['1+2*3^2', 19],
    ['10-4-3', 3],
    ['100/10/2', 5],
    ['8/4*2', 4],
    ['2*(3+(4-1))^2', 72],
    ['((2+3)*(4-(1+1)))', 10],
    ['3(2+1)', 9],
    ['2pi', 2 * Math.PI],
    ['-sin(-30)', 0.5],
    ['.5+.25', 0.75],
    ['1.5E3*2', 3000],
    ['2E-3', 0.002],
    ['6.02E23', 6.02e23],
    ['12.5%', 0.125],
  ])('%s = %s', (expression, expected) => {
    expect(calc(expression)).toBeCloseTo(expected, 12);
  });
});

describe('invalid input', () => {
  it.each([
    ['1/0', /Division by zero/],
    ['1+', /incomplete/],
    ['*3', /needs a number before it/],
    ['(1+2', /Missing closing parenthesis/],
    ['2)', /Unmatched closing parenthesis/],
    ['1..2', /two decimal points/],
    ['E3', /Scientific notation/],
    ['#', /Unexpected character/],
    ['foo(2)', /Unknown function/],
    ['sin', /needs parentheses/],
    ['sin(1,2)', /expects 1 input/],
    ['', /Enter an expression/],
    ['ans', /no previous result/],
    ['constructor', /Unknown name/],
    ['1E400', /too large/],
  ])('%s is rejected with a helpful message', (expression, pattern) => {
    expect(() => calc(expression)).toThrow(pattern);
  });
});
