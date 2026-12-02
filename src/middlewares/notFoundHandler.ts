import type { RequestHandler } from "express";
import { NotFoundError } from "../errors/index.ts";

/** Terminal handler for requests no route matched; hands a NotFoundError to the error handler. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new NotFoundError());
};
