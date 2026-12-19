import type { ResultLine } from '@/algebra/result';
import { formatReal } from '@/complex';
import { formatRational } from '@/math/format';
import type { Rational } from '@/math/rational';
import { ZERO, parseEntry, toNumber } from './entries';
import { parseVector, type Vector } from './matrix';
import { buildResult, type LinearHandler, type LinearInputs, type LinearResult, type MatrixBlock, type PlotVector } from './types';
import {
  angleBetween, basisOf, cross, dot, independence, magnitude, projection, requireSameLength, requireThreeDimensions,
  unitVector, vectorAdd, vectorRelationText, vectorScale, vectorSubtract,
} from './vectors';

export type VectorOperation =
  | 'vec-add'
  | 'vec-subtract'
  | 'vec-scale'
  | 'vec-dot'
  | 'vec-cross'
  | 'vec-magnitude'
  | 'vec-angle'
  | 'vec-projection'
  | 'vec-independence'
  | 'vec-basis';

export const VECTOR_LABELS: Record<VectorOperation, string> = {
  'vec-add': 'Vector add',
  'vec-subtract': 'Vector subtract',
  'vec-scale': 'Vector scalar multiply',
  'vec-dot': 'Dot product',
  'vec-cross': 'Cross product (3D)',
  'vec-magnitude': 'Magnitude and unit vector',
  'vec-angle': 'Angle between vectors',
  'vec-projection': 'Projection and orthogonal part',
  'vec-independence': 'Linear independence',
  'vec-basis': 'Basis and dimension',
};

const tuple = (v: Vector): string => `(${v.map((x) => formatRational(x)).join(', ')})`;
const vectorBlock = (label: string, v: Vector): MatrixBlock => ({ label, rows: v.map((x) => [formatRational(x)]) });
const plot = (label: string, components: readonly number[]): PlotVector => ({ label, components });
const exactPlot = (label: string, v: Vector): PlotVector => plot(label, v.map(toNumber));
const exactLine = (label: string, value: string): ResultLine => ({ label, value, tone: 'exact' });

function readPair(inputs: LinearInputs): { u: Vector; v: Vector } {
  return { u: parseVector(inputs.u, 'Vector u'), v: parseVector(inputs.v, 'Vector v') };
}

function runVecAdd(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireSameLength(u, v, 'Addition');
  const w = vectorAdd(u, v);
  return buildResult('u + v', {
    lines: [exactLine('u + v', tuple(w))],
    blocks: [vectorBlock('u', u), vectorBlock('v', v), vectorBlock('u + v', w)],
    vectors: [exactPlot('u', u), exactPlot('v', v), exactPlot('u + v', w)],
    steps: ['Add the entries in matching positions.'],
  });
}

function runVecSubtract(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireSameLength(u, v, 'Subtraction');
  const w = vectorSubtract(u, v);
  return buildResult('u − v', {
    lines: [exactLine('u − v', tuple(w))],
    blocks: [vectorBlock('u', u), vectorBlock('v', v), vectorBlock('u − v', w)],
    vectors: [exactPlot('u', u), exactPlot('v', v), exactPlot('u − v', w)],
    steps: ['Subtract the entries in matching positions.'],
  });
}

function runVecScale(inputs: LinearInputs): LinearResult {
  const u = parseVector(inputs.u, 'Vector u');
  const k = parseEntry(inputs.scalar);
  const w = vectorScale(k, u);
  return buildResult(`${formatRational(k)} · u`, {
    lines: [exactLine(`${formatRational(k)}·u`, tuple(w))],
    blocks: [vectorBlock('u', u), vectorBlock(`${formatRational(k)}·u`, w)],
    vectors: [exactPlot('u', u), exactPlot(`${formatRational(k)}·u`, w)],
    steps: [`Multiply every entry of u by ${formatRational(k)}.`],
  });
}

function runVecDot(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireSameLength(u, v, 'The dot product');
  const product = dot(u, v);
  const terms = u.map((x, i) => `${formatRational(x)}·${formatRational(v[i] ?? x)}`).join(' + ');
  return buildResult('u · v', {
    lines: [exactLine('u · v', formatRational(product))],
    blocks: [vectorBlock('u', u), vectorBlock('v', v)],
    vectors: [exactPlot('u', u), exactPlot('v', v)],
    steps: [`u · v = ${terms} = ${formatRational(product)}.`],
  });
}

function runVecCross(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireThreeDimensions(u, v, 'The cross product');
  const w = cross(u, v);
  const show = (x: Rational | undefined) => formatRational(x ?? ZERO);
  return buildResult('u × v', {
    lines: [exactLine('u × v', tuple(w))],
    blocks: [vectorBlock('u', u), vectorBlock('v', v), vectorBlock('u × v', w)],
    vectors: [exactPlot('u', u), exactPlot('v', v), exactPlot('u × v', w)],
    steps: [
      `First component: ${show(u[1])} · ${show(v[2])} − ${show(u[2])} · ${show(v[1])}.`,
      `Second component: ${show(u[2])} · ${show(v[0])} − ${show(u[0])} · ${show(v[2])}.`,
      `Third component: ${show(u[0])} · ${show(v[1])} − ${show(u[1])} · ${show(v[0])}.`,
    ],
    notes: ['The cross product is perpendicular to both u and v. Its length equals |u||v| sin θ.'],
  });
}

function runVecMagnitude(inputs: LinearInputs): LinearResult {
  const u = parseVector(inputs.u, 'Vector u');
  const length = magnitude(u);
  const unit = unitVector(u);
  const lines: ResultLine[] = [exactLine('|u|²', formatRational(dot(u, u)))];
  if (length.exact) {
    lines.push(exactLine('|u|', formatRational(length.exact)));
  } else {
    lines.push({ label: '|u| (approximate)', value: formatReal(length.approximate), tone: 'approx' });
  }
  const unitBlock = unit.exact
    ? vectorBlock('u / |u|', unit.exact)
    : { label: 'u / |u| (approximate)', rows: unit.approximate.map((x) => [formatReal(x)]) };
  return buildResult('Magnitude and unit vector', {
    lines,
    blocks: [vectorBlock('u', u), unitBlock],
    vectors: [exactPlot('u', u), plot('u / |u|', unit.approximate)],
    steps: ['|u| = √(u · u). The unit vector is u divided by its length.'],
    notes: length.exact ? [] : ['The length is irrational, so the unit vector is shown as a decimal approximation.'],
  });
}

function runVecAngle(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireSameLength(u, v, 'The angle');
  const angle = angleBetween(u, v);
  const tone = angle.exactLabel ? 'exact' : 'approx';
  const radiansText = angle.exactLabel ? `${angle.exactLabel} rad` : `${formatReal(angle.radians)} rad`;
  return buildResult('Angle between u and v', {
    lines: [
      { label: 'θ', value: radiansText, tone },
      { label: 'θ in degrees', value: `${formatReal((angle.radians * 180) / Math.PI)}°`, tone },
    ],
    blocks: [vectorBlock('u', u), vectorBlock('v', v)],
    vectors: [exactPlot('u', u), exactPlot('v', v)],
    steps: ['cos θ = (u · v) / (|u| |v|), so θ = arccos of that value. Angles are in radians, in the range [0, π].'],
  });
}

function runVecProjection(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireSameLength(u, v, 'The projection');
  const result = projection(u, v);
  return buildResult('Projection of u onto v', {
    lines: [
      exactLine('Scalar coefficient', formatRational(result.coefficient)),
      exactLine('proj_v u', tuple(result.projection)),
      exactLine('u − proj_v u', tuple(result.orthogonal)),
    ],
    blocks: [vectorBlock('u', u), vectorBlock('v', v), vectorBlock('proj_v u', result.projection), vectorBlock('Orthogonal part', result.orthogonal)],
    vectors: [exactPlot('u', u), exactPlot('v', v), exactPlot('proj_v u', result.projection), exactPlot('u − proj_v u', result.orthogonal)],
    steps: ['proj_v u = ((u · v) / (v · v)) v. The orthogonal part is u − proj_v u, which is perpendicular to v.'],
  });
}

function runVecIndependence(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireSameLength(u, v, 'Independence');
  const result = independence([u, v]);
  const lines: ResultLine[] = [
    result.independent
      ? exactLine('Status', 'Linearly independent')
      : { label: 'Status', value: 'Linearly dependent', tone: 'info' },
    exactLine('Rank', `${result.rank}`),
  ];
  if (result.relation) {
    lines.push(exactLine('Dependence relation', vectorRelationText(result.relation, ['u', 'v'])));
  }
  return buildResult('Linear independence of u and v', {
    lines,
    blocks: [vectorBlock('u', u), vectorBlock('v', v)],
    vectors: [exactPlot('u', u), exactPlot('v', v)],
    steps: ['Place u and v as columns of a matrix. They are independent exactly when the only solution of c₁u + c₂v = 0 is c₁ = c₂ = 0.'],
  });
}

function runVecBasis(inputs: LinearInputs): LinearResult {
  const { u, v } = readPair(inputs);
  requireSameLength(u, v, 'The basis');
  const basis = basisOf([u, v]);
  return buildResult('Basis and dimension of span{u, v}', {
    lines: [exactLine('Dimension', `${basis.length}`), ...basis.map((b, i) => exactLine(`Basis vector ${i + 1}`, tuple(b)))],
    blocks: [vectorBlock('u', u), vectorBlock('v', v), ...basis.map((b, i) => vectorBlock(`Basis vector ${i + 1}`, b))],
    vectors: basis.map((b, i) => exactPlot(`Basis ${i + 1}`, b)),
    steps: ['Keep the vectors that are not combinations of the ones before them. Their number is the dimension of the span.'],
    notes: basis.length === 0 ? ['Both vectors are zero, so the span is {0} with dimension 0 and an empty basis.'] : [],
  });
}

export const vectorHandlers: Record<VectorOperation, LinearHandler> = {
  'vec-add': runVecAdd,
  'vec-subtract': runVecSubtract,
  'vec-scale': runVecScale,
  'vec-dot': runVecDot,
  'vec-cross': runVecCross,
  'vec-magnitude': runVecMagnitude,
  'vec-angle': runVecAngle,
  'vec-projection': runVecProjection,
  'vec-independence': runVecIndependence,
  'vec-basis': runVecBasis,
};
