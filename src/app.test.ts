import { pino } from "pino";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";

const logger = pino({ level: "silent" });

describe("createApp", () => {
  it("responds on /", async () => {
    const res = await request(createApp({ logger })).get("/");

    expect(res.status).toBe(200);
    expect(res.text).toBe("Hello world!");
  });

  it("does not expose the x-powered-by header", async () => {
    const res = await request(createApp({ logger })).get("/");

    expect(res.headers).not.toHaveProperty("x-powered-by");
  });

  describe("health checks", () => {
    it("reports liveness on /health", async () => {
      const res = await request(createApp({ logger })).get("/health");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok" });
    });

    it("reports ready on /ready", async () => {
      const res = await request(createApp({ logger })).get("/ready");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok" });
    });

    it("returns 503 on /ready when not ready", async () => {
      const app = createApp({ logger, isReady: () => false });
      const res = await request(app).get("/ready");

      expect(res.status).toBe(503);
      expect(res.body).toEqual({ status: "unavailable" });
    });
  });

  describe("error handling", () => {
    it("returns a JSON 404 for unknown routes", async () => {
      const res = await request(createApp({ logger })).get("/nope");

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        error: { message: "The requested resource was not found" },
      });
    });

    it("returns 400 for malformed JSON bodies", async () => {
      const res = await request(createApp({ logger }))
        .post("/")
        .set("content-type", "application/json")
        .send("{not json");

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("error.message");
    });
  });
});
