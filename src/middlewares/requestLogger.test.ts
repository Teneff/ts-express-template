import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { requestLogger } from "./requestLogger.ts";

const app = express();
app.use(requestLogger);
app.get("/id", (req, res) => {
  res.json({ id: req.id });
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("requestLogger", () => {
  it("generates a request ID and returns it in the x-request-id header", async () => {
    const res = await request(app).get("/id");

    expect(res.headers["x-request-id"]).toMatch(UUID);
    expect(res.body).toEqual({ id: res.headers["x-request-id"] });
  });

  it("generates a different ID for each request", async () => {
    const first = await request(app).get("/id");
    const second = await request(app).get("/id");

    expect(first.headers["x-request-id"]).not.toBe(
      second.headers["x-request-id"],
    );
  });

  it("reuses the incoming x-request-id", async () => {
    const res = await request(app)
      .get("/id")
      .set("x-request-id", "gateway-req.42:a_b");

    expect(res.headers["x-request-id"]).toBe("gateway-req.42:a_b");
    expect(res.body).toEqual({ id: "gateway-req.42:a_b" });
  });

  it.each([
    ["contains unsafe characters", 'abc"; <script>'],
    ["is too long", "a".repeat(129)],
    ["is empty", ""],
  ])("replaces an incoming ID that %s", async (_case, incoming) => {
    const res = await request(app).get("/id").set("x-request-id", incoming);

    expect(res.headers["x-request-id"]).toMatch(UUID);
  });
});
