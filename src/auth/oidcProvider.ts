import { createRemoteJWKSet, type JWTVerifyGetKey } from "jose";
import { z } from "zod";
import { config } from "../config/index.ts";
import { logger } from "../logger.ts";

const DISCOVERY_TIMEOUT_MS = 5_000;

/** The parts of an OpenID Provider Metadata document the service uses. */
const discoveryDocumentSchema = z.object({
  issuer: z.url(),
  jwks_uri: z.url(),
});

export interface OidcProvider {
  /** Expected `iss` claim. */
  readonly issuer: string;
  /** The provider's signing keys, fetched on first use and cached by jose. */
  readonly jwks: JWTVerifyGetKey;
}

/**
 * Resolves the provider's issuer and signing keys. In discovery mode, fetches the discovery
 * document; throws if it can't be fetched or is invalid, so the service doesn't start without it.
 */
export async function resolveProvider(
  provider: typeof config.oidc.provider,
): Promise<OidcProvider> {
  const { issuer, jwksUri } =
    "discoveryUrl" in provider
      ? await discover(provider.discoveryUrl)
      : provider;
  return { issuer, jwks: createRemoteJWKSet(new URL(jwksUri)) };
}

async function discover(
  discoveryUrl: string,
): Promise<{ issuer: string; jwksUri: string }> {
  let response: Response;
  try {
    response = await fetch(discoveryUrl, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(
      `Could not fetch the OIDC discovery document from ${discoveryUrl}`,
      { cause: error },
    );
  }
  if (!response.ok) {
    throw new Error(
      `The OIDC discovery document at ${discoveryUrl} responded with ${String(response.status)}`,
    );
  }

  const result = discoveryDocumentSchema.safeParse(
    await response.json().catch(() => undefined),
  );
  if (!result.success) {
    throw new Error(
      `The OIDC discovery document at ${discoveryUrl} is invalid:\n${z.prettifyError(result.error)}`,
    );
  }
  return { issuer: result.data.issuer, jwksUri: result.data.jwks_uri };
}

export const oidcProvider = await resolveProvider(config.oidc.provider);

logger.debug({ issuer: oidcProvider.issuer }, "OIDC provider resolved");
