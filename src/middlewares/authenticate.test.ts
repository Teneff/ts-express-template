import express from "express";
import { generateKeyPair } from "jose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signToken, stubJwksEndpoint } from "../testing/oidc.ts";
import { authenticate } from "./authenticate.ts";
import { errorHandler } from "./errorHandler.ts";

const app = express();
app.use(authenticate);
app.get("/", (_req, res) => {
  res.json(res.locals.auth);
});
app.use(errorHandler);

const unauthorized = {
  error: { message: "The request lacks valid authentication credentials" },
};

describe("authenticate", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Runs first: once jose has cached the keys, it doesn't fetch them again.
  it("fails with a 500 when the provider's keys can't be fetched", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("fetch failed"),
    );

    const res = await request(app)
      .get("/")
      .auth(await signToken(), { type: "bearer" });

    expect(res.status).toBe(500);
  });

  describe("with the provider's keys available", () => {
    beforeEach(() => {
      stubJwksEndpoint();
    });

    it("stores the caller on res.locals.auth", async () => {
      const token = await signToken({
        sub: "user-1",
        roles: ["idp-admins", "unmapped"],
      });

      const res = await request(app).get("/").auth(token, { type: "bearer" });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        subject: "user-1",
        roles: ["admin", "user"],
        claims: expect.objectContaining({
          sub: "user-1",
          iss: "https://issuer.test",
        }) as unknown,
      });
    });

    it.each([
      ["no Authorization header", undefined],
      ["another scheme", "Basic dXNlcjpwYXNz"],
      ["an empty bearer token", "Bearer "],
      ["a token that is not a JWT", "Bearer not-a-jwt"],
    ])("rejects %s", async (_case, header) => {
      const req = request(app).get("/");
      const res = await (header === undefined
        ? req
        : req.set("authorization", header));

      expect(res.status).toBe(401);
      expect(res.body).toEqual(unauthorized);
    });

    it.each([
      ["an expired token", () => signToken(undefined, { expiresAt: 0 })],
      [
        "another issuer",
        () => signToken(undefined, { issuer: "https://evil.test" }),
      ],
      [
        "another audience",
        () => signToken(undefined, { audience: "other-service" }),
      ],
      [
        "a token signed with another key",
        async () =>
          signToken(undefined, {
            key: (await generateKeyPair("RS256")).privateKey,
          }),
      ],
      [
        "an algorithm that isn't allowed",
        () =>
          signToken(undefined, {
            alg: "HS256",
            key: new TextEncoder().encode("a-shared-secret-of-32-bytes-long"),
          }),
      ],
      ["a token without a subject", () => signToken({})],
    ])("rejects %s", async (_case, sign) => {
      const res = await request(app)
        .get("/")
        .auth(await sign(), { type: "bearer" });

      expect(res.status).toBe(401);
      expect(res.body).toEqual(unauthorized);
    });
  });
});
