import express from "express";
import { pino } from "pino";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler, HttpError, notFoundHandler } from "./errors.ts";

function appWithRoute(handler: express.RequestHandler): express.Express {
  const app = express();
  app.use(pinoHttp({ logger: pino({ level: "silent" }) }));
  app.get("/test", handler);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe("errorHandler", () => {
  it("uses status and message from HttpError", async () => {
    const app = appWithRoute(() => {
      throw new HttpError(418, "I'm a teapot");
    });

    const res = await request(app).get("/test");

    expect(res.status).toBe(418);
    expect(res.body).toEqual({ error: { message: "I'm a teapot" } });
  });

  it("hides details of unexpected errors", async () => {
    const app = appWithRoute(() => {
      throw new Error("database password is hunter2");
    });

    const res = await request(app).get("/test");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { message: "Internal Server Error" } });
  });

  it("handles rejected promises from async handlers", async () => {
    const app = appWithRoute(async () => {
      await Promise.resolve();
      throw new HttpError(409, "Conflict");
    });

    const res = await request(app).get("/test");

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { message: "Conflict" } });
  });
});
