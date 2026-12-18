export type CalculusErrorKind = 'syntax' | 'unsupported' | 'domain';

export class CalculusError extends Error {
  readonly kind: CalculusErrorKind;

  constructor(message: string, kind: CalculusErrorKind = 'syntax') {
    super(message);
    this.name = 'CalculusError';
    this.kind = kind;
  }
}
