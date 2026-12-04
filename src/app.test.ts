import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "./app.ts";
import { setReady } from "./readiness.ts";
import { signToken, stubJwksEndpoint } from "./testing/oidc.ts";

describe("app", () => {
  beforeEach(() => {
    stubJwksEndpoint();
  });

  afterEach(() => {
    setReady(true);
    vi.restoreAllMocks();
  });

  it("responds on /", async () => {
    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.text).toBe("Hello world!");
  });

  it("returns a request ID on every response", async () => {
    const res = await request(app).get("/health");

    expect(res.headers).toHaveProperty("x-request-id");
  });

  it("does not expose the x-powered-by header", async () => {
    const res = await request(app).get("/");

    expect(res.headers).not.toHaveProperty("x-powered-by");
  });

  describe("health checks", () => {
    it("reports liveness on /health", async () => {
      const res = await request(app).get("/health");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok" });
    });

    it("reports ready on /ready", async () => {
      const res = await request(app).get("/ready");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok" });
    });

    it("returns 503 on /ready when not ready", async () => {
      setReady(false);
      const res = await request(app).get("/ready");

      expect(res.status).toBe(503);
      expect(res.body).toEqual({ status: "unavailable" });
    });
  });

  describe("/me", () => {
    it("requires an access token", async () => {
      const res = await request(app).get("/me");

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: {
          message: "The request lacks valid authentication credentials",
        },
      });
    });

    it("returns the caller's subject and mapped roles", async () => {
      const token = await signToken({ sub: "user-1", roles: ["idp-users"] });

      const res = await request(app).get("/me").auth(token, { type: "bearer" });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ subject: "user-1", roles: ["user"] });
    });
  });

  describe("error handling", () => {
    it("requires an access token for unknown routes", async () => {
      const res = await request(app).get("/nope");

      expect(res.status).toBe(401);
    });

    it("returns a JSON 404 for unknown routes", async () => {
      const res = await request(app)
        .get("/nope")
        .auth(await signToken(), { type: "bearer" });

      expect(res.status).toBe(404);
      expect(res.headers).toHaveProperty("x-request-id");
      expect(res.body).toEqual({
        error: { message: "The requested resource was not found" },
      });
    });

    it("returns 400 for malformed JSON bodies", async () => {
      const res = await request(app)
        .post("/")
        .set("content-type", "application/json")
        .send("{not json");

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("error.message");
    });

    it("returns 413 for bodies over BODY_LIMIT", async () => {
      const res = await request(app)
        .post("/")
        .set("content-type", "application/json")
        .send(JSON.stringify({ data: "x".repeat(200 * 1024) }));

      expect(res.status).toBe(413);
    });
  });
});
