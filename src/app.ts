import express from "express";
import {
  errorHandler,
  jsonBodyParser,
  notFoundHandler,
  requestLogger,
} from "./middlewares/index.ts";
import { healthRouter, rootRouter } from "./routes/index.ts";

export const app = express();

app.disable("x-powered-by");

app.use(requestLogger);
app.use(jsonBodyParser);

app.use(healthRouter);
app.use(rootRouter);

app.use(notFoundHandler);
app.use(errorHandler);
