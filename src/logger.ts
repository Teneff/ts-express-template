import { pino } from "pino";
import { config } from "./config/index.ts";

function createLogger(): pino.Logger {
  try {
    return pino({
      level: config.app.logLevel,
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
      ],
      ...(config.app.logFormat === "pretty" && {
        transport: { target: "pino-pretty" },
      }),
    });
  } catch (error) {
    if (config.app.logFormat === "pretty") {
      throw new Error(
        "LOG_FORMAT=pretty requires the pino-pretty package, which is a devDependency. Use LOG_FORMAT=json or install pino-pretty.",
        { cause: error },
      );
    }
    throw error;
  }
}

export const logger = createLogger();
