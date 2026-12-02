import { pino, type Logger } from "pino";
import type { Config } from "./config.ts";

export function createLogger({
  LOG_LEVEL,
  NODE_ENV,
}: Pick<Config, "LOG_LEVEL" | "NODE_ENV">): Logger {
  return pino({
    level: LOG_LEVEL,
    redact: [
      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
    ],
    // Human-readable logs locally; newline-delimited JSON everywhere else.
    // pino-pretty is a devDependency, so it must never be used in production.
    ...(NODE_ENV === "development" && {
      transport: { target: "pino-pretty" },
    }),
  });
}
