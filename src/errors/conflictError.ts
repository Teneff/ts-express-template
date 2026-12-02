export class ConflictError extends Error {
  override readonly name = "ConflictError";

  constructor(options?: ErrorOptions) {
    super(
      "The request conflicts with the current state of a resource",
      options,
    );
  }
}
