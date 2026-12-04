import { z } from "zod";
import { parseEnv } from "./parseEnv.ts";

const appSchema = z
  .object({
    PORT: z.coerce.number().int().min(0).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    // `pretty` requires pino-pretty, a devDependency — it is not installed in the Docker image.
    LOG_FORMAT: z.enum(["json", "pretty"]).default("json"),
    // Maximum request body size, in the format accepted by the `bytes` package: "100kb", "1mb", "2048".
    BODY_LIMIT: z
      .string()
      .regex(
        /^\d+(\.\d+)?\s*(b|kb|mb|gb)?$/i,
        'Expected a size like "100kb" or "1mb"',
      )
      .default("100kb"),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  })
  .transform((env) => ({
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    logFormat: env.LOG_FORMAT,
    bodyLimit: env.BODY_LIMIT,
    shutdownTimeoutMs: env.SHUTDOWN_TIMEOUT_MS,
  }));

export type AppConfig = z.output<typeof appSchema>;

/** The service's own settings. Throws on invalid input. */
export function loadApp(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return parseEnv(appSchema, env);
}

export const app = loadApp();
