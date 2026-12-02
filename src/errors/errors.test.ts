import { describe, expect, it } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "./index.ts";

describe.each([
  [ConflictError, "The request conflicts with the current state of a resource"],
  [
    ForbiddenError,
    "The authenticated client is not allowed to perform this action",
  ],
  [NotFoundError, "The requested resource was not found"],
  [UnauthorizedError, "The request lacks valid authentication credentials"],
  [ValidationError, "The request contains invalid data"],
])("%o", (ErrorType, message) => {
  it("is an Error named after its class", () => {
    const error = new ErrorType();

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(ErrorType.name);
    expect(String(error)).toBe(`${ErrorType.name}: ${message}`);
  });

  it("has a descriptive message", () => {
    expect(new ErrorType().message).toBe(message);
  });

  it("keeps the cause", () => {
    const cause = new Error("root cause");

    expect(new ErrorType({ cause }).cause).toBe(cause);
  });
});
