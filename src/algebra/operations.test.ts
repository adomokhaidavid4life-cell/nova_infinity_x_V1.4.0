import { describe, expect, it } from 'vitest';
import { AlgebraError } from './errors';
import { runOperation, splitRelation } from './operations';
import type { AlgebraResult } from './result';

const values = (result: AlgebraResult) => result.lines.map((line) => line.value);
const tones = (result: AlgebraResult) => result.lines.map((line) => line.tone);

function errorKind(fn: () => unknown): string | null {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof AlgebraError ? error.kind : 'other';
  }
}

describe('simplify', () => {
  it('expands products', () => {
    expect(values(runOperation('simplify', '(x+1)*(x-1)'))).toEqual(['x^2 - 1']);
  });

  it('collects like terms', () => {
    expect(values(runOperation('simplify', '2x + 3x - x'))).toEqual(['4x']);
  });

  it('cancels common factors in a rational expression', () => {
    expect(values(runOperation('simplify', '(x^2-1)/(x-1)'))).toEqual(['x + 1']);
  });

  it('gives an exact fraction and a labelled decimal for numbers', () => {
    const result = runOperation('simplify', '1/2 + 1/3');
    expect(values(result)[0]).toContain('5/6');
    expect(tones(result)).toEqual(['exact', 'approx']);
  });

  it('rejects an empty input', () => {
    expect(errorKind(() => runOperation('simplify', '   '))).toBe('syntax');
  });

  it('rejects an unclosed bracket', () => {
    expect(errorKind(() => runOperation('simplify', '(x+1'))).toBe('syntax');
  });

  it('rejects unsupported functions with a clear error', () => {
    expect(errorKind(() => runOperation('simplify', 'sqrt(x)'))).toBe('unsupported');
  });
});

describe('factor', () => {
  it('factors a monic quadratic', () => {
    const result = runOperation('factor', 'x^2 - 5x + 6');
    expect(values(result)).toEqual(['(x - 2)(x - 3)']);
    expect(tones(result)).toEqual(['exact']);
  });

  it('pulls out a common constant', () => {
    expect(values(runOperation('factor', '2x^2 - 8'))).toEqual(['2(x + 2)(x - 2)']);
  });

  it('factors out a root at zero', () => {
    const text = values(runOperation('factor', 'x^3 - x'))[0];
    expect(text).toContain('(x - 1)');
    expect(text).toContain('(x + 1)');
    expect(text).toContain('x');
  });

  it('leaves an irreducible quadratic over the rationals unchanged', () => {
    expect(values(runOperation('factor', 'x^2 + 1'))).toEqual(['(x^2 + 1)']);
  });

  it('cancels a common factor before factoring a rational expression', () => {
    expect(values(runOperation('factor', '(x^2 - 4)/(x + 2)'))[0]).toBe('(x - 2)');
  });

  it('factors the numerator and denominator of a rational expression that does not cancel', () => {
    expect(values(runOperation('factor', '(x^2 - 4)/(x^2 + 1)'))[0]).toBe('(x + 2)(x - 2)/(x^2 + 1)');
  });
});

describe('divide', () => {
  it('gives quotient and remainder for non-exact division', () => {
    const result = runOperation('divide', '(x^2 + 1)/(x - 1)');
    expect(values(result)).toEqual(['x + 1', '2', 'x + 1 + (2)/(x - 1)']);
  });

  it('reports exact division as a polynomial quotient with no remainder', () => {
    const result = runOperation('divide', '(x^3 - 1)/(x - 1)');
    expect(values(result)[0]).toBe('x^2 + x + 1');
    expect(result.lines.some((line) => line.label === 'Remainder')).toBe(false);
  });

  it('shows a zero remainder when a denominator stays in the expression', () => {
    const result = runOperation('divide', '(x^3 + 2x - 3)/(x^2 + 1)');
    expect(values(result)[0]).toBe('x');
    expect(values(result)[1]).toBe('x - 3');
  });

  it('divides by a zero polynomial with a domain error', () => {
    expect(errorKind(() => runOperation('divide', '(x+1)/(x-x)'))).toBe('domain');
  });

  it('divides numbers as a plain fraction', () => {
    expect(values(runOperation('divide', '(6)/(4)'))[0]).toContain('3/2');
  });

  it('rejects two different variables', () => {
    expect(errorKind(() => runOperation('divide', '(x+y)/(x-1)'))).toBe('unsupported');
  });
});

describe('substitute', () => {
  it('evaluates a polynomial exactly', () => {
    const result = runOperation('substitute', 'x^2 + 3x', 'x = 2');
    expect(values(result)[0]).toBe('10');
    expect(tones(result)[0]).toBe('exact');
  });

  it('evaluates a rational expression', () => {
    expect(values(runOperation('substitute', '(x+1)/(x+3)', 'x = 1'))[0]).toContain('1/2');
  });

  it('reports a zero denominator as a domain error', () => {
    expect(errorKind(() => runOperation('substitute', '(x+1)/(x-1)', 'x = 1'))).toBe('domain');
  });

  it('requires at least one value', () => {
    expect(errorKind(() => runOperation('substitute', 'x^2', ''))).toBe('syntax');
  });

  it('requires name = value format', () => {
    expect(errorKind(() => runOperation('substitute', 'x^2', '2'))).toBe('syntax');
  });
});

describe('solve equations', () => {
  it('solves a linear equation', () => {
    expect(values(runOperation('solve', '2x + 3 = 7'))).toEqual(['x = 2']);
  });

  it('reports no solution for a contradiction', () => {
    expect(values(runOperation('solve', '3x + 1 = 3x + 4'))).toEqual(['No solution']);
  });

  it('solves a quadratic with two rational roots', () => {
    expect(values(runOperation('solve', 'x^2 - 5x + 6 = 0'))).toEqual(['x = 2', 'x = 3']);
  });

  it('gives a double root once', () => {
    expect(values(runOperation('solve', 'x^2 - 4x + 4 = 0'))).toEqual(['x = 2']);
  });

  it('gives exact surds for an irrational quadratic', () => {
    const result = runOperation('solve', 'x^2 - 2 = 0');
    expect(values(result)).toEqual(['x = -√2', 'x ≈ -1.41421356237', 'x = √2', 'x ≈ 1.41421356237']);
    expect(tones(result)).toEqual(['exact', 'approx', 'exact', 'approx']);
  });

  it('reports no real solutions for a negative discriminant', () => {
    expect(values(runOperation('solve', 'x^2 + 1 = 0'))).toEqual(['No solution']);
  });

  it('moves terms from both sides', () => {
    expect(values(runOperation('solve', 'x^2 = 3x - 2'))).toEqual(['x = 1', 'x = 2']);
  });

  it('solves a cubic with three rational roots', () => {
    expect(values(runOperation('solve', 'x^3 - 2x^2 - 5x + 6 = 0'))).toEqual(['x = -2', 'x = 1', 'x = 3']);
  });

  it('finds every rational root of a quartic by deflation', () => {
    expect(values(runOperation('solve', 'x^4 - 5x^2 + 4 = 0'))).toEqual(['x = -2', 'x = -1', 'x = 1', 'x = 2']);
  });

  it('removes the factor x from an equation with a zero root', () => {
    expect(values(runOperation('solve', 'x^3 - x = 0'))).toEqual(['x = -1', 'x = 0', 'x = 1']);
  });

  it('labels an irrational cubic root as an approximation', () => {
    const result = runOperation('solve', 'x^3 - 3 = 0');
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].tone).toBe('approx');
    expect(result.lines[0].value).toMatch(/^x ≈ 1\.44224/);
  });

  it('solves an equation with a variable in the denominator', () => {
    const result = runOperation('solve', '1/x = 2');
    expect(values(result)).toEqual(['x = 1/2']);
    expect(result.notes.join(' ')).toContain('x ≠ 0');
  });

  it('solves a rational equation and rejects the excluded value', () => {
    const result = runOperation('solve', 'x/(x-1) = 2');
    expect(values(result)).toEqual(['x = 2']);
    expect(result.notes.join(' ')).toContain('x ≠ 1');
  });

  it('rejects radicals with a clear unsupported error', () => {
    expect(errorKind(() => runOperation('solve', 'sqrt(x) = 2'))).toBe('unsupported');
  });

  it('rejects a single equation with two variables', () => {
    expect(errorKind(() => runOperation('solve', '2x + y = 5'))).toBe('unsupported');
  });

  it('rejects two equals signs', () => {
    expect(errorKind(() => runOperation('solve', 'x = 1 = 2'))).toBe('syntax');
  });

  it('rejects an empty equation', () => {
    expect(errorKind(() => runOperation('solve', '  '))).toBe('syntax');
  });
});

describe('solve systems', () => {
  it('solves two linear equations', () => {
    expect(values(runOperation('solve', '2x + y = 5; x - y = 1'))).toEqual(['x = 2', 'y = 1']);
  });

  it('reports contradictory equations', () => {
    expect(values(runOperation('solve', 'x + y = 1; x + y = 2'))).toEqual([
      'No solution (the equations contradict each other)',
    ]);
  });

  it('reports infinitely many solutions for dependent equations', () => {
    const result = runOperation('solve', 'x + y = 1; 2x + 2y = 2');
    expect(result.notes.join(' ')).toContain('Infinitely many solutions');
  });

  it('solves a three-variable system', () => {
    expect(values(runOperation('solve', 'x + y + z = 6; x - y = 0; y - z = 0'))).toEqual(['x = 2', 'y = 2', 'z = 2']);
  });

  it('rejects a nonlinear system', () => {
    expect(errorKind(() => runOperation('solve', 'x^2 - 2x + 1 = 0; x = 1'))).toBe('unsupported');
  });

  it('rejects inequalities inside a system', () => {
    expect(errorKind(() => runOperation('solve', 'x + y = 1; x > 0'))).toBe('unsupported');
  });
});

describe('solve inequalities', () => {
  it('solves a linear inequality', () => {
    expect(values(runOperation('solve', '2x + 3 > 7'))).toEqual(['x ∈ (2, ∞)']);
  });

  it('includes the boundary for a non-strict inequality', () => {
    expect(values(runOperation('solve', '2x + 3 <= 7'))).toEqual(['x ∈ (-∞, 2]']);
  });

  it('solves a quadratic inequality between roots', () => {
    expect(values(runOperation('solve', 'x^2 - 4 < 0'))).toEqual(['x ∈ (-2, 2)']);
  });

  it('solves a quadratic inequality outside roots', () => {
    expect(values(runOperation('solve', 'x^2 + 3x - 4 >= 0'))).toEqual(['x ∈ (-∞, -4] ∪ [1, ∞)']);
  });

  it('reports no solution when nothing satisfies it', () => {
    expect(values(runOperation('solve', 'x^2 + 1 < 0'))).toEqual(['No solution']);
  });

  it('is true everywhere when the sign never changes', () => {
    expect(values(runOperation('solve', 'x^2 + 1 > 0'))).toEqual(['x ∈ (-∞, ∞)']);
  });

  it('excludes values that make a denominator zero', () => {
    const result = runOperation('solve', '1/(x-1) > 0');
    expect(values(result)).toEqual(['x ∈ (1, ∞)']);
    expect(result.notes.join(' ')).toContain('denominator');
  });

  it('accepts the ≥ symbol', () => {
    expect(values(runOperation('solve', 'x ≥ 3'))).toEqual(['x ∈ [3, ∞)']);
  });
});

describe('relation parsing', () => {
  it('splits an equation at its sign', () => {
    const { relation } = splitRelation('x + 1 <= 2');
    expect(relation).toBe('<=');
  });

  it('treats an expression with no sign as equal to zero', () => {
    const { relation } = splitRelation('x - 1');
    expect(relation).toBe('=');
  });
});
