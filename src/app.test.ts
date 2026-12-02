import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { app } from "./app.ts";
import { setReady } from "./readiness.ts";

describe("app", () => {
  afterEach(() => {
    setReady(true);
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

  describe("error handling", () => {
    it("returns a JSON 404 for unknown routes", async () => {
      const res = await request(app).get("/nope");

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        error: {
          message: "The requested resource was not found",
          requestId: res.headers["x-request-id"],
        },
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
