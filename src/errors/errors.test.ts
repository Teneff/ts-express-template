import { describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "./index.ts";

describe.each([ConflictError, NotFoundError, ValidationError])(
  "%o",
  (ErrorType) => {
    it("is an Error named after its class", () => {
      const error = new ErrorType("message");

      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe(ErrorType.name);
      expect(error.message).toBe("message");
      expect(error.stack).toContain(ErrorType.name);
    });

    it("keeps the cause", () => {
      const cause = new Error("root cause");

      expect(new ErrorType("message", { cause }).cause).toBe(cause);
    });
  },
);
