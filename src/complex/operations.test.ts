import { describe, expect, it } from 'vitest';
import { MathError } from '@/math/errors';
import { parseAngle } from './parse';
import { runComplexOperation, type ComplexInputs, type ComplexOperation } from './operations';
import type { ComplexResult } from './result';
import { complex, cAbs } from './numeric';

const BASE: ComplexInputs = {
  z: '3 + 4i',
  w: '1 - 2i',
  n: '3',
  angle: 'pi/3',
  fn: 'sin',
  coefficients: ['1', '0', '1'],
};

function run(operation: ComplexOperation, overrides: Partial<ComplexInputs> = {}): ComplexResult {
  return runComplexOperation(operation, { ...BASE, ...overrides });
}

function valueOf(result: ComplexResult, label: string): string {
  const line = result.lines.find((candidate) => candidate.label === label);
  if (!line) throw new Error(`No line labelled ${label}`);
  return line.value;
}

function resultPoints(result: ComplexResult) {
  return result.points.filter((point) => point.role === 'result');
}

describe('arithmetic operations', () => {
  it('adds and subtracts exactly', () => {
    expect(valueOf(run('add'), 'z + w')).toBe('4 + 2i');
    expect(valueOf(run('subtract'), 'z − w')).toBe('2 + 6i');
  });

  it('multiplies using i² = -1', () => {
    expect(valueOf(run('multiply'), 'z × w')).toBe('11 - 2i');
  });

  it('divides by multiplying by the conjugate', () => {
    expect(valueOf(run('divide'), 'z ÷ w')).toBe('-1 + 2i');
    const result = run('divide');
    expect(result.notes[0]).toMatch(/Check/);
  });

  it('refuses division by zero', () => {
    expect(() => run('divide', { w: '0' })).toThrow(MathError);
    expect(() => run('divide', { w: '0' })).toThrow(/divide by zero/i);
  });

  it('checks that z times its conjugate equals |z|^2 through the parts view', () => {
    const result = run('properties', { z: '3 + 4i' });
    expect(valueOf(result, 'Conjugate z̄')).toBe('3 - 4i');
    expect(valueOf(result, 'Squared modulus |z|²')).toBe('25');
    expect(valueOf(result, 'Modulus |z|')).toBe('5');
  });
});

describe('parts and forms', () => {
  it('gives the exact argument for pure imaginary and axis numbers', () => {
    const result = run('properties', { z: '-2i' });
    expect(valueOf(result, 'Argument arg z')).toMatch(/^-π\/2 rad/);
    expect(valueOf(result, 'Polar form')).toBe('2(cos -π/2 + i sin -π/2)');
  });

  it('gives a labelled approximate argument for general numbers', () => {
    const result = run('properties', { z: '1 + 2i' });
    const argument = result.lines.find((line) => line.label === 'Argument arg z');
    expect(argument?.tone).toBe('approx');
    expect(argument?.value).toMatch(/^1\.107148718 rad/);
  });

  it('reports that zero has no argument', () => {
    const result = run('properties', { z: '0' });
    expect(valueOf(result, 'Argument arg z')).toMatch(/Undefined/);
  });
});

describe('Euler form', () => {
  it('writes pi/3 in Euler form with an approximate rectangular part', () => {
    const result = run('euler', { angle: 'pi/3' });
    expect(valueOf(result, 'Euler form')).toBe('e^(iπ/3)');
    expect(valueOf(result, 'Rectangular form')).toBe('≈ 0.5 + 0.8660254038i');
  });

  it('gives exact rectangular form at pi and the identity note', () => {
    const result = run('euler', { angle: 'pi' });
    expect(valueOf(result, 'Rectangular form')).toBe('-1');
    expect(result.notes.some((note) => note.includes('e^(iπ) + 1 = 0'))).toBe(true);
  });

  it('reads symbolic angles with pi', () => {
    expect(parseAngle('pi/2')).toEqual({ radians: Math.PI / 2, symbolic: true });
    expect(parseAngle('-2pi/3').radians).toBeCloseTo((-2 * Math.PI) / 3, 12);
    expect(parseAngle('0.5')).toEqual({ radians: 0.5, symbolic: false });
    expect(() => parseAngle('abc')).toThrow(/real number/);
  });
});

describe('powers and roots', () => {
  it('computes integer powers exactly', () => {
    expect(valueOf(run('power', { z: '1 + i', w: '8' }), 'z^8')).toBe('16');
    expect(valueOf(run('power', { z: '1 + i', w: '-2' }), 'z^-2')).toBe('-1/2i');
  });

  it('gives the principal square root exactly for w = 1/2', () => {
    const result = run('power', { z: '-4', w: '1/2' });
    expect(valueOf(result, 'z^(1/2)')).toBe('2i');
  });

  it('gives a labelled approximate principal value for non-integer exponents', () => {
    const result = run('power', { z: '-1', w: '1/3' });
    expect(result.lines[0]?.tone).toBe('approx');
    expect(result.lines[0]?.value).toBe('≈ 0.5 + 0.8660254038i');
  });

  it('gives exact square roots as a pair', () => {
    const result = run('roots', { z: '-4', n: '2' });
    expect(result.lines.map((line) => line.value)).toEqual(['2i', '-2i']);
  });

  it('gives n roots whose nth powers return to z', () => {
    const result = run('roots', { z: '8', n: '3' });
    const roots = resultPoints(result);
    expect(roots).toHaveLength(3);
    for (const root of roots) {
      expect(cAbs(complex(root.re, root.im))).toBeCloseTo(2, 9);
      const cube = complex(root.re, root.im);
      const value = complex(
        cube.re * cube.re * cube.re - 3 * cube.re * cube.im * cube.im,
        3 * cube.re * cube.re * cube.im - cube.im * cube.im * cube.im
      );
      expect(value.re).toBeCloseTo(8, 9);
      expect(value.im).toBeCloseTo(0, 9);
    }
  });

  it('returns z itself for the first root and a single zero root for z = 0', () => {
    expect(resultPoints(run('roots', { z: '2 + i', n: '1' }))[0]?.re).toBeCloseTo(2, 12);
    expect(valueOf(run('roots', { z: '0', n: '4' }), 'Root 0')).toBe('≈ 0');
    expect(run('roots', { z: '0', n: '4' }).lines).toHaveLength(1);
  });

  it('validates the root index', () => {
    expect(() => run('roots', { n: '0' })).toThrow(/between 1 and 50/);
    expect(() => run('roots', { n: '2.5' })).toThrow(/whole number/);
  });
});

describe('De Moivre', () => {
  it('matches the exact power for an integer exponent', () => {
    const result = run('demoivre', { z: '1 + i', n: '8' });
    expect(valueOf(result, 'Exact power z^n')).toBe('16');
    expect(result.notes.some((note) => note.includes('agrees'))).toBe(true);
  });

  it('handles negative exponents', () => {
    const result = run('demoivre', { z: '1 + i', n: '-2' });
    expect(valueOf(result, 'Exact power z^n')).toBe('-1/2i');
  });

  it('delegates z = 0 to the exact power rules', () => {
    expect(valueOf(run('demoivre', { z: '0', n: '2' }), 'z^2')).toBe('0');
    expect(() => run('demoivre', { z: '0', n: '-1' })).toThrow(/negative power/);
  });
});

describe('logarithms', () => {
  it('gives Log(-1) = i pi as the principal value', () => {
    const result = run('log', { z: '-1' });
    expect(valueOf(result, 'Principal value Log z')).toBe('≈ 3.141592654i');
  });

  it('lists branch values differing by 2 pi i', () => {
    const result = run('log', { z: 'i' });
    const k0 = result.lines.find((line) => line.label === 'Branch k = 0');
    const k1 = result.lines.find((line) => line.label === 'Branch k = 1');
    expect(k0?.value).toBe('≈ 1.570796327i');
    expect(k1?.value).toBe('≈ 7.853981634i');
  });

  it('refuses the logarithm of zero', () => {
    expect(() => run('log', { z: '0' })).toThrow(/logarithm of 0/);
  });
});

describe('functions', () => {
  it('returns exact values at zero', () => {
    expect(valueOf(run('function', { z: '0', fn: 'cos' }), 'cos(0)')).toBe('1');
    expect(valueOf(run('function', { z: '0', fn: 'sin' }), 'sin(0)')).toBe('0');
  });

  it('evaluates sin(iy) = i sinh y approximately', () => {
    const result = run('function', { z: '0 + i', fn: 'sin' });
    expect(result.lines[0]?.value).toBe('≈ 1.175201194i');
  });
});

describe('equation solving', () => {
  it('solves z^2 + 1 = 0 with exact roots i and -i', () => {
    const result = run('solve', { coefficients: ['1', '0', '1'] });
    expect(result.lines.map((line) => line.value)).toEqual(['i', '-i']);
  });

  it('solves z^2 - 2z + 2 = 0 with roots 1 + i and 1 - i', () => {
    const result = run('solve', { coefficients: ['1', '-2', '2'] });
    expect(result.lines.map((line) => line.value)).toEqual(['1 + i', '1 - i']);
  });

  it('solves z^2 = 2i with exact roots ±(1 + i)', () => {
    const result = run('solve', { coefficients: ['1', '0', '-2i'] });
    expect(result.lines.map((line) => line.value)).toEqual(['1 + i', '-1 - i']);
  });

  it('reports one repeated root for a zero discriminant', () => {
    const result = run('solve', { coefficients: ['1', '2', '1'] });
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.value).toBe('-1');
  });

  it('solves linear equations exactly', () => {
    const result = run('solve', { coefficients: ['2', '-4i'] });
    expect(result.lines[0]?.value).toBe('2i');
  });

  it('reduces the degree when the leading coefficient is zero', () => {
    const result = run('solve', { coefficients: ['0', '1', '-1'] });
    expect(result.lines[0]?.value).toBe('1');
  });

  it('reports no solution and every solution for constants', () => {
    expect(run('solve', { coefficients: ['0', '0', '5'] }).lines[0]?.value).toBe('No solution');
    expect(run('solve', { coefficients: ['0', '0'] }).lines[0]?.value).toBe('Every complex number is a solution');
  });

  it('finds three approximate roots of z^3 = 1 and checks them', () => {
    const result = run('solve', { coefficients: ['1', '0', '0', '-1'] });
    expect(result.lines).toHaveLength(3);
    expect(result.lines.every((line) => line.tone === 'approx')).toBe(true);
    expect(result.notes.some((note) => note.includes('passes the substitution check'))).toBe(true);
  });
});

describe('input handling', () => {
  it('reports an input that is not a number clearly', () => {
    expect(() => run('add', { z: 'hello' })).toThrow(/z must be a complex number/);
    expect(() => run('add', { w: '' })).toThrow(/w must be a complex number/);
  });
});
