/** The request conflicts with the current state of a resource (e.g. a duplicate). */
export class ConflictError extends Error {
  override readonly name = "ConflictError";
}
