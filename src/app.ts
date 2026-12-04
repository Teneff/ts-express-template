import express from "express";
import {
  authenticate,
  errorHandler,
  jsonBodyParser,
  notFoundHandler,
  requestLogger,
} from "./middlewares/index.ts";
import { healthRouter, meRouter, rootRouter } from "./routes/index.ts";

export const app = express();

app.disable("x-powered-by");

app.use(requestLogger);
app.use(jsonBodyParser);

// Public routes.
app.use(healthRouter);
app.use(rootRouter);

// Everything below requires a valid access token.
app.use(authenticate);
app.use(meRouter);

app.use(notFoundHandler);
app.use(errorHandler);
