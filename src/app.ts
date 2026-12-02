import express, { type Express } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { errorHandler, notFoundHandler } from "./error-handler.ts";
import { HEALTH_PATHS, healthRouter } from "./health.ts";

export interface AppDependencies {
  logger: Logger;
  isReady?: () => boolean;
}

export function createApp({
  logger,
  isReady = () => true,
}: AppDependencies): Express {
  const app = express();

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
  app.use(express.json({ limit: "100kb" }));

  app.use(healthRouter({ isReady }));

  app.get("/", (_req, res) => {
    res.send("Hello world!");
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
