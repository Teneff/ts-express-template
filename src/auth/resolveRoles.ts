import type { JWTPayload } from "jose";
import type { config } from "../config/index.ts";

/**
 * The service's roles for a verified token: the provider roles from the configured claim,
 * mapped with the role mapping. Without a mapping, provider roles are used as they are; with
 * one, provider roles it doesn't list grant nothing. A token without the claim has no roles.
 */
export function resolveRoles(
  payload: JWTPayload,
  roles: typeof config.oidc.roles,
): string[] {
  const providerRoles = toRoleList(readClaim(payload, roles.claim));
  const appRoles =
    roles.mapping.size === 0
      ? providerRoles
      : providerRoles.flatMap((role) => roles.mapping.get(role) ?? []);
  return [...new Set(appRoles)];
}

/**
 * Reads a claim by its exact name first (namespaced claims such as `https://example.com/roles`
 * contain dots), then as a dot path into nested claims (`realm_access.roles`).
 */
function readClaim(payload: JWTPayload, claim: string): unknown {
  if (Object.hasOwn(payload, claim)) {
    return payload[claim];
  }
  let value: unknown = payload;
  for (const key of claim.split(".")) {
    if (
      typeof value !== "object" ||
      value === null ||
      !Object.hasOwn(value, key)
    ) {
      return undefined;
    }
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

/** Providers send roles as an array, or as one space- or comma-separated string. */
function toRoleList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter(
      (role): role is string => typeof role === "string" && role !== "",
    );
  }
  if (typeof value === "string") {
    return value.split(/[\s,]+/).filter((role) => role !== "");
  }
  return [];
}
