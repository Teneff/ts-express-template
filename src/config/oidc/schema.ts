import type { JWTVerifyOptions } from "jose";
import { z } from "zod";

/** Asymmetric JWS algorithms a provider can sign access tokens with. */
export const SIGNING_ALGORITHMS = [
  "RS256",
  "RS384",
  "RS512",
  "PS256",
  "PS384",
  "PS512",
  "ES256",
  "ES384",
  "ES512",
  "EdDSA",
  "Ed25519",
] as const;

/** An unset or empty variable (`OIDC_ISSUER=`) is `undefined`. */
function optional<Schema extends z.ZodType>(schema: Schema) {
  return z.preprocess(
    (value) => (value === "" ? undefined : value),
    schema.optional(),
  );
}

/** A comma-separated list, trimmed, without empty items. */
function listOf<Item extends z.ZodType<string, string>>(item: Item) {
  return z
    .string()
    .transform((value) =>
      value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry !== ""),
    )
    .pipe(z.array(item));
}

/**
 * `providerRole:appRole` pairs. The app role follows the last colon, so provider roles may
 * contain colons (URNs). Several pairs may share a provider role to grant several app roles.
 */
const roleMappingSchema = listOf(
  z.string().regex(/^\S+:[^\s:]+$/, 'Expected "providerRole:appRole" pairs'),
).transform((pairs): ReadonlyMap<string, readonly string[]> => {
  const mapping = new Map<string, string[]>();
  for (const pair of pairs) {
    const separator = pair.lastIndexOf(":");
    const providerRole = pair.slice(0, separator);
    const appRole = pair.slice(separator + 1);
    mapping.set(providerRole, [...(mapping.get(providerRole) ?? []), appRole]);
  }
  return mapping;
});

export type OidcProviderConfig =
  /** Issuer and JWKS URI are read from the provider's discovery document at startup. */
  | { readonly discoveryUrl: string }
  /** Issuer and JWKS URI are configured directly; nothing is fetched at startup. */
  | { readonly issuer: string; readonly jwksUri: string };

export interface RolesConfig {
  /** Claim holding the provider's roles: a claim name, or a dot path into nested claims. */
  readonly claim: string;
  /** Provider role to app roles. Empty: provider roles are used as they are. */
  readonly mapping: ReadonlyMap<string, readonly string[]>;
}

export const oidcSchema = z
  .object({
    OIDC_DISCOVERY_URL: optional(z.url()),
    OIDC_ISSUER: optional(z.url()),
    OIDC_JWKS_URI: optional(z.url()),
    OIDC_AUDIENCE: listOf(z.string()).refine(
      (audiences) => audiences.length > 0,
      "Expected at least one audience",
    ),
    OIDC_ALGORITHMS: z
      .string()
      .default("RS256")
      .pipe(listOf(z.enum(SIGNING_ALGORITHMS)))
      .refine(
        (algorithms) => algorithms.length > 0,
        "Expected at least one algorithm",
      ),
    OIDC_ROLES_CLAIM: z.string().trim().min(1).default("roles"),
    OIDC_ROLE_MAPPING: z.string().default("").pipe(roleMappingSchema),
  })
  .transform((env, ctx) => {
    const provider = toProviderConfig(env);
    if (typeof provider === "string") {
      ctx.issues.push({ code: "custom", message: provider, input: env });
      return z.NEVER;
    }
    return {
      provider,
      verify: {
        audience: env.OIDC_AUDIENCE,
        algorithms: env.OIDC_ALGORITHMS,
      } satisfies JWTVerifyOptions,
      roles: {
        claim: env.OIDC_ROLES_CLAIM,
        mapping: env.OIDC_ROLE_MAPPING,
      } satisfies RolesConfig,
    };
  });

/** Picks the configuration mode, or returns why the variables don't form one. */
function toProviderConfig(env: {
  OIDC_DISCOVERY_URL?: string | undefined;
  OIDC_ISSUER?: string | undefined;
  OIDC_JWKS_URI?: string | undefined;
}): OidcProviderConfig | string {
  const { OIDC_DISCOVERY_URL, OIDC_ISSUER, OIDC_JWKS_URI } = env;
  const explicit = OIDC_ISSUER !== undefined || OIDC_JWKS_URI !== undefined;

  if (OIDC_DISCOVERY_URL !== undefined) {
    return explicit
      ? "Set either OIDC_DISCOVERY_URL, or OIDC_ISSUER and OIDC_JWKS_URI, not both"
      : { discoveryUrl: OIDC_DISCOVERY_URL };
  }
  if (OIDC_ISSUER !== undefined && OIDC_JWKS_URI !== undefined) {
    return { issuer: OIDC_ISSUER, jwksUri: OIDC_JWKS_URI };
  }
  return "Set OIDC_DISCOVERY_URL, or both OIDC_ISSUER and OIDC_JWKS_URI";
}
