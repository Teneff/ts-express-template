import { pino } from "pino";
import { config } from "./config.ts";

function createLogger(): pino.Logger {
  try {
    return pino({
      level: config.LOG_LEVEL,
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
      ],
      ...(config.LOG_FORMAT === "pretty" && {
        transport: { target: "pino-pretty" },
      }),
    });
  } catch (error) {
    if (config.LOG_FORMAT === "pretty") {
      throw new Error(
        "LOG_FORMAT=pretty requires the pino-pretty package, which is a devDependency. Use LOG_FORMAT=json or install pino-pretty.",
        { cause: error },
      );
    }
    throw error;
  }
}

export const logger = createLogger();
