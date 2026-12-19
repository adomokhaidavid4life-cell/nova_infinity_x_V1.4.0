import {
  Atom,
  Box,
  Calculator,
  Cpu,
  LineChart,
  ListOrdered,
  Sigma,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

export type WorkspaceId =
  | 'calculator'
  | 'algebra'
  | 'calculus'
  | 'graphing'
  | 'linear'
  | 'complex'
  | 'numerics'
  | 'sequences';

export interface WorkspaceDefinition {
  id: WorkspaceId;
  label: string;
  description: string;
  icon: LucideIcon;
  status: 'ready' | 'planned';
  capabilities?: string[];
}

export const WORKSPACES: WorkspaceDefinition[] = [
  {
    id: 'calculator',
    label: 'Calculator',
    description: 'Scientific arithmetic with live preview, exact fractions and angle modes.',
    icon: Calculator,
    status: 'ready',
  },
  {
    id: 'algebra',
    label: 'Algebra',
    description: 'Symbolic expressions, equation solving and inequalities with step-by-step working.',
    icon: Sigma,
    status: 'ready',
    capabilities: ['Symbolic simplification and expansion', 'Equation and system solving', 'Inequalities with domain analysis'],
  },
  {
    id: 'calculus',
    label: 'Calculus',
    description: 'Derivatives, integrals, limits, continuity, asymptotes and improper integrals.',
    icon: TrendingUp,
    status: 'ready',
    capabilities: ['Symbolic differentiation to any order', 'Indefinite, definite and improper integrals', 'Limits, one-sided limits and infinity behaviour', 'Continuity, asymptotes, extrema and concavity'],
  },
  {
    id: 'graphing',
    label: 'Graphing',
    description: 'Interactive plots of functions with zooming, panning, asymptote-aware curves and calculus analysis.',
    icon: LineChart,
    status: 'ready',
    capabilities: ['Multiple functions on one plot with colours and visibility', 'Zoom, pan, grid and editable axis ranges', 'Live cursor readout and undefined-point breaks', 'Critical points, shape and asymptote analysis'],
  },
  {
    id: 'linear',
    label: 'Matrices & Vectors',
    description: 'Matrix arithmetic, determinants, inverses and vector operations.',
    icon: Box,
    status: 'ready',
    capabilities: ['Matrix arithmetic, transpose, trace and powers', 'Determinants, inverses, rank and row reduction', 'LU factorisation and solving linear systems', 'Eigenvalues, eigenvectors and characteristic polynomials', 'Vector products, angles, projections and bases'],
  },
  {
    id: 'complex',
    label: 'Complex Numbers',
    description: 'Complex arithmetic, polar and Euler forms, roots, logarithms and an interactive Argand plane.',
    icon: Atom,
    status: 'ready',
    capabilities: ['Arithmetic, conjugates, modulus and argument', 'Polar, Euler and exponential forms', 'Powers, roots, principal logs and De Moivre', 'Polynomial equations and an interactive Argand plane'],
  },
  {
    id: 'numerics',
    label: 'Numerical Methods',
    description: 'Root finding and numerical integration, with error estimates and convergence plots.',
    icon: Cpu,
    status: 'ready',
    capabilities: ['Bisection, Newton and secant methods with iteration tables', 'Trapezoid, Simpson, adaptive Simpson and Romberg integration', 'Observed order of convergence and a convergence plot', 'Integrals checked against the exact value when one exists'],
  },
  {
    id: 'sequences',
    label: 'Sequences & Series',
    description: 'Sequence limits, convergence tests, series sums with error bars, and recurrences with cobweb diagrams.',
    icon: ListOrdered,
    status: 'ready',
    capabilities: ['Exact limits where possible, honest numerical ones otherwise', 'Ratio, root, comparison, integral and alternating-series tests', 'Sums to high precision with an error estimate, and closed-form matches', 'Fixed points, stability and cobweb diagrams for aₙ₊₁ = f(aₙ)'],
  },
];
