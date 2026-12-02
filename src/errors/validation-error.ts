/** Input from the client is invalid (malformed or failing business rules). */
export class ValidationError extends Error {
  override readonly name = "ValidationError";
}
