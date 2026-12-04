import {
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWTPayload,
} from "jose";
import { vi } from "vitest";

// Matches the OIDC_* test environment in vitest.config.ts.
export const TEST_ISSUER = "https://issuer.test";
export const TEST_JWKS_URI = "https://issuer.test/jwks";
export const TEST_AUDIENCE = "ts-express-template";

const KEY_ID = "test-key";
const { privateKey, publicKey } = await generateKeyPair("RS256");

/** The test provider's public keys, as its JWKS endpoint serves them. */
export const testJwks = {
  keys: [{ ...(await exportJWK(publicKey)), kid: KEY_ID, alg: "RS256" }],
};

export interface SignOptions {
  readonly issuer?: string;
  readonly audience?: string;
  /** A jose time span (`"5m"`) or a timestamp in seconds. */
  readonly expiresAt?: string | number;
  /** Defaults to the test provider's key. */
  readonly key?: CryptoKey | Uint8Array;
  readonly alg?: string;
}

/** Signs an access token the way the test provider would; options make it invalid on purpose. */
export async function signToken(
  claims: JWTPayload = { sub: "user-1" },
  {
    issuer = TEST_ISSUER,
    audience = TEST_AUDIENCE,
    expiresAt = "5m",
    key = privateKey,
    alg = "RS256",
  }: SignOptions = {},
): Promise<string> {
  return new SignJWT(claims)
    .setProtectedHeader({ alg, kid: KEY_ID })
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(key);
}

/**
 * Serves `testJwks` from the test JWKS URI (jose fetches it with the global `fetch`) and
 * fails any other request. Restore it with `vi.restoreAllMocks()`.
 */
export function stubJwksEndpoint() {
  return vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = input instanceof Request ? input.url : String(input);
    return Promise.resolve(
      url === TEST_JWKS_URI
        ? Response.json(testJwks)
        : new Response(null, { status: 404 }),
    );
  });
}
