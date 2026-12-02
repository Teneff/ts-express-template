import { z } from "zod";

const configSchema = z.object({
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
});

export type Config = z.infer<typeof configSchema>;

/** Parses and validates configuration from environment variables. Throws on invalid input. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

export const config = loadConfig();
