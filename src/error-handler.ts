import type { ErrorRequestHandler, RequestHandler } from "express";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "./errors/index.ts";

type ErrorClass = abstract new (...args: never[]) => Error;

/**
 * Maps errors to HTTP status codes. Errors listed here are expected failures, so their
 * message is sent to the client. Matching uses `instanceof`, so subclasses inherit their
 * parent's status; the first match wins, so list subclasses before their parents.
 */
const statusByError: readonly (readonly [ErrorClass, number])[] = [
  [ValidationError, 400],
  [NotFoundError, 404],
  [ConflictError, 409],
];

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Cannot ${req.method} ${req.path}`));
};

export const errorHandler: ErrorRequestHandler = (
  err: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const { status, message } = toClientError(err);
  if (status >= 500) {
    // pino-http picks this up and logs the request as errored, including the stack.
    res.err = err instanceof Error ? err : new Error(String(err));
  }

  res.status(status).json({ error: { message } });
};

function toClientError(err: unknown): { status: number; message: string } {
  if (err instanceof Error) {
    const mapped = statusByError.find(
      ([ErrorType]) => err instanceof ErrorType,
    );
    if (mapped) {
      return { status: mapped[1], message: err.message };
    }
    // Errors raised by Express itself and its body parser (http-errors), e.g. malformed JSON
    // or an oversized body, carry their own status and flag client-safe messages with `expose`.
    if (isExposedHttpError(err)) {
      return { status: err.status, message: err.message };
    }
  }
  return { status: 500, message: "Internal Server Error" };
}

function isExposedHttpError(
  err: Error,
): err is Error & { status: number; expose: true } {
  return (
    "status" in err &&
    typeof err.status === "number" &&
    "expose" in err &&
    err.expose === true
  );
}
