import express from "express";
import { pinoHttp } from "pino-http";
import { errorHandler, notFoundHandler } from "./errorHandler.ts";
import { HEALTH_PATHS, healthRouter } from "./health.ts";
import { config } from "./config.ts";
import { logger } from "./logger.ts";
import { isReady } from "./readiness.ts";

export const app = express();

app.disable("x-powered-by");

app.use(
  pinoHttp({
    logger,
    autoLogging: {
      ignore: (req) => HEALTH_PATHS.includes(req.url),
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
  }),
);
app.use(express.json({ limit: config.BODY_LIMIT }));

app.use(healthRouter({ isReady }));

app.get("/", (_req, res) => {
  res.send("Hello world!");
});

app.use(notFoundHandler);
app.use(errorHandler);
