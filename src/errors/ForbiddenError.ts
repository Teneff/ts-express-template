export class ForbiddenError extends Error {
  override readonly name = "ForbiddenError";

  constructor(options?: ErrorOptions) {
    super(
      "The authenticated client is not allowed to perform this action",
      options,
    );
  }
}
