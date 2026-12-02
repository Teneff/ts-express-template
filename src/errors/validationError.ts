export class ValidationError extends Error {
  override readonly name = "ValidationError";

  constructor(options?: ErrorOptions) {
    super("The request contains invalid data", options);
  }
}
