import { pino, type Logger } from "pino";
import type { Config } from "./config.ts";

export function createLogger({
  LOG_LEVEL,
  LOG_FORMAT,
}: Pick<Config, "LOG_LEVEL" | "LOG_FORMAT">): Logger {
  try {
    return pino({
      level: LOG_LEVEL,
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
      ],
      ...(LOG_FORMAT === "pretty" && {
        transport: { target: "pino-pretty" },
      }),
    });
  } catch (error) {
    if (LOG_FORMAT === "pretty") {
      throw new Error(
        "LOG_FORMAT=pretty requires the pino-pretty package, which is a devDependency. Use LOG_FORMAT=json or install pino-pretty.",
        { cause: error },
      );
    }
    throw error;
  }
}
