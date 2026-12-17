export const PLOT_PALETTE = ['#38bdf8', '#fbbf24', '#a78bfa', '#34d399', '#f472b6', '#60a5fa', '#fb923c', '#e2e8f0'] as const;

export const MAX_FUNCTIONS = 8;

export interface GraphExample {
  readonly label: string;
  readonly expression: string;
}

export const GRAPH_EXAMPLES: readonly GraphExample[] = [
  { label: 'Parabola', expression: 'x^2 - 2x - 3' },
  { label: 'Cubic', expression: 'x^3 - 3x' },
  { label: 'Rational', expression: '(2x^2 + 1) / (x^2 - 1)' },
  { label: 'Reciprocal', expression: '1 / x' },
  { label: 'Sine', expression: 'sin(x)' },
  { label: 'Tangent', expression: 'tan(x)' },
  { label: 'Exponential', expression: 'e^x' },
  { label: 'Logarithm', expression: 'ln(x)' },
  { label: 'Gaussian', expression: 'e^(-x^2)' },
  { label: 'Hyperbolic', expression: 'sinh(x)' },
  { label: 'Arctangent', expression: 'atan(x)' },
  { label: 'Absolute value', expression: 'abs(x) / x' },
  { label: 'Sliders: a sin(bx)', expression: 'a*sin(b*x)' },
  { label: 'Sliders: ax² + bx + c', expression: 'a*x^2 + b*x + c' },
  { label: 'Sliders: aˣ', expression: 'a^x' },
];
