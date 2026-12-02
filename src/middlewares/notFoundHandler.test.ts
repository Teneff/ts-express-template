import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler } from "./errorHandler.ts";
import { notFoundHandler } from "./notFoundHandler.ts";

describe("notFoundHandler", () => {
  it("responds 404 for unmatched routes", async () => {
    const app = express();
    app.use(notFoundHandler);
    app.use(errorHandler);

    const res = await request(app).get("/missing");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { message: "The requested resource was not found" },
    });
  });
});
