import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";
import { logger } from "../logger.ts";
import { HEALTH_PATHS } from "../routes/index.ts";

const REQUEST_ID_HEADER = "x-request-id";

// Incoming IDs end up in logs and response headers, so only short, plain tokens are reused.
const REUSABLE_REQUEST_ID = /^[\w.:-]{1,128}$/;

export const requestLogger = pinoHttp({
  logger,
  /**
   * Reuses the request ID set by the gateway (or the calling service) so one ID follows the
   * request across services; otherwise generates one. Either way it's echoed back to the client.
   */
  genReqId: (req, res) => {
    const incoming = req.headers[REQUEST_ID_HEADER];
    const id =
      typeof incoming === "string" && REUSABLE_REQUEST_ID.test(incoming)
        ? incoming
        : randomUUID();
    res.setHeader(REQUEST_ID_HEADER, id);
    return id;
  },
  autoLogging: {
    ignore: (req) => req.url !== undefined && HEALTH_PATHS.includes(req.url),
  },
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
});
