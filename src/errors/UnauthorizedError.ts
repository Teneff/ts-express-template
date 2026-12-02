export class UnauthorizedError extends Error {
  override readonly name = "UnauthorizedError";

  constructor(options?: ErrorOptions) {
    super("The request lacks valid authentication credentials", options);
  }
}
