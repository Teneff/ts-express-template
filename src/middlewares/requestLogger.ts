import { pinoHttp } from "pino-http";
import { logger } from "../logger.ts";
import { HEALTH_PATHS } from "../routes/index.ts";

export const requestLogger = pinoHttp({
  logger,
  autoLogging: {
    ignore: (req) => req.url !== undefined && HEALTH_PATHS.includes(req.url),
  },
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
});
