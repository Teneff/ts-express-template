export class NotFoundError extends Error {
  override readonly name = "NotFoundError";

  constructor(options?: ErrorOptions) {
    super("The requested resource was not found", options);
  }
}
