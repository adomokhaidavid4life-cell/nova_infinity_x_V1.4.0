import type { LinearInputs, LinearResult, LinearHandler } from './types';
import { MATRIX_LABELS, matrixHandlers, type MatrixOperation } from './matrixOperations';
import { VECTOR_LABELS, vectorHandlers, type VectorOperation } from './vectorOperations';

export type LinearOperation = MatrixOperation | VectorOperation;

export const LINEAR_OPERATION_LABELS: Record<LinearOperation, string> = { ...MATRIX_LABELS, ...VECTOR_LABELS };

function isMatrixOperation(operation: LinearOperation): operation is MatrixOperation {
  return operation in matrixHandlers;
}

export function runLinearOperation(operation: LinearOperation, inputs: LinearInputs): LinearResult {
  const handler: LinearHandler = isMatrixOperation(operation)
    ? matrixHandlers[operation]
    : vectorHandlers[operation];
  return handler(inputs);
}
