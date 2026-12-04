import { describe, expect, it } from "vitest";
import { loadOidc } from "./config.ts";

const discovery = {
  OIDC_DISCOVERY_URL:
    "https://idp.example.com/.well-known/openid-configuration",
  OIDC_AUDIENCE: "my-service",
};

const explicit = {
  OIDC_ISSUER: "https://idp.example.com",
  OIDC_JWKS_URI: "https://idp.example.com/jwks",
  OIDC_AUDIENCE: "my-service",
};

describe("loadOidc", () => {
  describe("provider", () => {
    it("uses the discovery document when OIDC_DISCOVERY_URL is set", () => {
      expect(loadOidc(discovery).provider).toEqual({
        discoveryUrl: discovery.OIDC_DISCOVERY_URL,
      });
    });

    it("uses the issuer and JWKS URI when both are set", () => {
      expect(loadOidc(explicit).provider).toEqual({
        issuer: explicit.OIDC_ISSUER,
        jwksUri: explicit.OIDC_JWKS_URI,
      });
    });

    it("treats empty variables as unset", () => {
      expect(
        loadOidc({ ...discovery, OIDC_ISSUER: "", OIDC_JWKS_URI: "" }).provider,
      ).toEqual({ discoveryUrl: discovery.OIDC_DISCOVERY_URL });
    });

    it.each([
      ["neither mode", { OIDC_AUDIENCE: "my-service" }],
      ["only the issuer", { ...explicit, OIDC_JWKS_URI: undefined }],
      ["only the JWKS URI", { ...explicit, OIDC_ISSUER: undefined }],
      ["both modes", { ...explicit, ...discovery }],
      [
        "a discovery URL that is not a URL",
        { ...discovery, OIDC_DISCOVERY_URL: "idp" },
      ],
    ])("rejects %s", (_case, env) => {
      expect(() => loadOidc(env)).toThrow(/Invalid environment configuration/);
    });
  });

  describe("verification", () => {
    it("requires an audience", () => {
      expect(() => loadOidc({ ...explicit, OIDC_AUDIENCE: undefined })).toThrow(
        /OIDC_AUDIENCE/,
      );
      expect(() => loadOidc({ ...explicit, OIDC_AUDIENCE: " , " })).toThrow(
        /OIDC_AUDIENCE/,
      );
    });

    it("accepts several audiences and defaults the algorithms to RS256", () => {
      expect(loadOidc({ ...explicit, OIDC_AUDIENCE: "a, b" }).verify).toEqual({
        audience: ["a", "b"],
        algorithms: ["RS256"],
      });
    });

    it("parses the algorithm list", () => {
      expect(
        loadOidc({ ...explicit, OIDC_ALGORITHMS: "RS256,ES256" }).verify
          .algorithms,
      ).toEqual(["RS256", "ES256"]);
    });

    it.each(["HS256", "none", ""])("rejects OIDC_ALGORITHMS=%s", (value) => {
      expect(() => loadOidc({ ...explicit, OIDC_ALGORITHMS: value })).toThrow(
        /OIDC_ALGORITHMS/,
      );
    });
  });

  describe("roles", () => {
    it("reads the roles claim and uses provider roles as they are by default", () => {
      expect(loadOidc(explicit).roles).toEqual({
        claim: "roles",
        mapping: new Map(),
      });
    });

    it("parses the role mapping", () => {
      const { roles } = loadOidc({
        ...explicit,
        OIDC_ROLES_CLAIM: "realm_access.roles",
        OIDC_ROLE_MAPPING:
          "idp-admins:admin, idp-admins:user,idp-users:user,urn:idp:viewer:reader",
      });

      expect(roles.claim).toBe("realm_access.roles");
      expect(roles.mapping).toEqual(
        new Map([
          ["idp-admins", ["admin", "user"]],
          ["idp-users", ["user"]],
          ["urn:idp:viewer", ["reader"]],
        ]),
      );
    });

    it.each(["admin", "idp-admins:", ":admin", "idp admins:admin"])(
      "rejects the mapping pair %j",
      (pair) => {
        expect(() =>
          loadOidc({ ...explicit, OIDC_ROLE_MAPPING: pair }),
        ).toThrow(/providerRole:appRole/);
      },
    );
  });
});
