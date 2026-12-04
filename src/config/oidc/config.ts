import type { z } from "zod";
import { parseEnv } from "../parseEnv.ts";
import { oidcSchema } from "./schema.ts";

export type OidcConfig = z.output<typeof oidcSchema>;

/** The OpenID Connect provider that issues the access tokens the service accepts. Throws on invalid input. */
export function loadOidc(env: NodeJS.ProcessEnv = process.env): OidcConfig {
  return parseEnv(oidcSchema, env);
}

export const oidc = loadOidc();
