import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      LOG_LEVEL: "silent",
      // Explicit mode, so loading the app fetches nothing; tests sign tokens with src/testing/oidc.ts.
      OIDC_ISSUER: "https://issuer.test",
      OIDC_JWKS_URI: "https://issuer.test/jwks",
      OIDC_AUDIENCE: "ts-express-template",
      OIDC_ROLE_MAPPING: "idp-admins:admin,idp-admins:user,idp-users:user",
    },
    include: ["src/**/*.test.ts"],
    coverage: {
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/index.ts", "src/testing/**"],
    },
  },
});
