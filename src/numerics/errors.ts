export class NumericsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NumericsError';
  }
}
