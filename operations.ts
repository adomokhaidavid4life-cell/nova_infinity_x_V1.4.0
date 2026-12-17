import { parseAngle, parseComplex, parseInteger } from './parse';
import { runArithmetic, type BinaryOperation } from './arithmetic';
import { runEuler, runFunction, runLog, runProperties } from './analysis';
import { runDeMoivre, runPower, runRoots } from './powers';
import { runSolve } from './solve';
import { type ComplexResult } from './result';
import { type TrigFunction } from './numeric';

export type ComplexOperation =
  | BinaryOperation
  | 'power'
  | 'roots'
  | 'demoivre'
  | 'properties'
  | 'euler'
  | 'log'
  | 'function'
  | 'solve';

export const COMPLEX_OPERATION_LABELS: Record<ComplexOperation, string> = {
  add: 'Add',
  subtract: 'Subtract',
  multiply: 'Multiply',
  divide: 'Divide',
  power: 'Power',
  roots: 'Roots',
  demoivre: 'De Moivre',
  properties: 'Parts & forms',
  euler: 'Euler form',
  log: 'Logarithm',
  function: 'Functions',
  solve: 'Solve',
};

export interface ComplexInputs {
  readonly z: string;
  readonly w: string;
  readonly n: string;
  readonly angle: string;
  readonly fn: TrigFunction;
  readonly coefficients: readonly string[];
}

const MAX_ROOT_INDEX = 50;
const MAX_POWER_INDEX = 1000;

export function runComplexOperation(operation: ComplexOperation, inputs: ComplexInputs): ComplexResult {
  switch (operation) {
    case 'add':
    case 'subtract':
    case 'multiply':
    case 'divide':
      return runArithmetic(operation, parseComplex(inputs.z, 'z'), parseComplex(inputs.w, 'w'));
    case 'power':
      return runPower(parseComplex(inputs.z, 'z'), parseComplex(inputs.w, 'w'));
    case 'roots':
      return runRoots(parseComplex(inputs.z, 'z'), parseInteger(inputs.n, 'n', 1, MAX_ROOT_INDEX));
    case 'demoivre':
      return runDeMoivre(parseComplex(inputs.z, 'z'), parseInteger(inputs.n, 'n', -MAX_POWER_INDEX, MAX_POWER_INDEX));
    case 'properties':
      return runProperties(parseComplex(inputs.z, 'z'));
    case 'euler':
      return runEuler(parseAngle(inputs.angle));
    case 'log':
      return runLog(parseComplex(inputs.z, 'z'));
    case 'function':
      return runFunction(inputs.fn, parseComplex(inputs.z, 'z'));
    case 'solve':
      return runSolve(inputs.coefficients.map((text, index) => parseComplex(text, `Coefficient ${index + 1}`)));
  }
}
