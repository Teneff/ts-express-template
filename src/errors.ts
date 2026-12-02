import type { ErrorRequestHandler, RequestHandler } from "express";

/** Throw (or pass to `next`) from a route to send a specific status with a client-visible message. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "HttpError";
    this.status = status;
  }
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, `Cannot ${req.method} ${req.path}`));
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
  if (err instanceof HttpError) {
    return { status: err.status, message: err.message };
  }
  // Errors from Express internals and body-parser (http-errors) flag safe messages with `expose`.
  if (
    err instanceof Error &&
    "status" in err &&
    typeof err.status === "number" &&
    "expose" in err &&
    err.expose === true
  ) {
    return { status: err.status, message: err.message };
  }
  return { status: 500, message: "Internal Server Error" };
}
