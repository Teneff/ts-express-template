import type { RequestHandler } from "express";
import { errors, jwtVerify, type JWTPayload } from "jose";
import { oidcProvider, resolveRoles } from "../auth/index.ts";
import { config } from "../config/index.ts";
import { UnauthorizedError } from "../errors/index.ts";

/** The authenticated caller, stored on `res.locals.auth` by `authenticate`. */
export interface Auth {
  /** The token's `sub` claim. */
  readonly subject: string;
  /** The service's roles, mapped from the provider's (see `resolveRoles`). */
  readonly roles: readonly string[];
  /** All claims of the verified token. */
  readonly claims: JWTPayload;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- augments Express's global types
  namespace Express {
    interface Locals {
      auth?: Auth;
    }
  }
}

const BEARER_TOKEN = /^Bearer +([\w.~+/-]+=*)$/i;

/**
 * Errors that mean the token itself is unacceptable (401). Anything else, such as the
 * provider's JWKS being unreachable, is the service's failure and propagates as a 500.
 */
const INVALID_TOKEN_ERRORS = [
  errors.JWTClaimValidationFailed,
  errors.JWTExpired,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
  errors.JWKSNoMatchingKey,
  errors.JWKSMultipleMatchingKeys,
];

/**
 * Verifies the `Authorization: Bearer` access token against the OIDC provider: signature,
 * issuer, audience, algorithm and expiry. Stores the caller on `res.locals.auth`, or throws
 * `UnauthorizedError` when the token is missing or invalid.
 */
export const authenticate: RequestHandler = async (req, res, next) => {
  const token = BEARER_TOKEN.exec(req.headers.authorization ?? "")?.[1];
  if (token === undefined) {
    throw new UnauthorizedError();
  }

  const payload = await verify(token);
  res.locals.auth = {
    subject: payload.sub,
    roles: resolveRoles(payload, config.oidc.roles),
    claims: payload,
  };
  next();
};

async function verify(token: string): Promise<JWTPayload & { sub: string }> {
  try {
    const { payload } = await jwtVerify(token, oidcProvider.jwks, {
      ...config.oidc.verify,
      issuer: oidcProvider.issuer,
      // A token without an expiry would never expire; one without a subject identifies no one.
      requiredClaims: ["exp", "sub"],
    });
    if (typeof payload.sub !== "string") {
      throw new errors.JWTClaimValidationFailed(
        'the "sub" claim must be a string',
        payload,
        "sub",
        "invalid",
      );
    }
    return { ...payload, sub: payload.sub };
  } catch (error) {
    if (INVALID_TOKEN_ERRORS.some((ErrorType) => error instanceof ErrorType)) {
      throw new UnauthorizedError({ cause: error });
    }
    throw error;
  }
}
