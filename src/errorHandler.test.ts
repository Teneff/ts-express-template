import express from "express";
import { pino } from "pino";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler, notFoundHandler } from "./errorHandler.ts";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "./errors/index.ts";

function appWithRoute(handler: express.RequestHandler): express.Express {
  const app = express();
  app.use(pinoHttp({ logger: pino({ level: "silent" }) }));
  app.use(express.json());
  app.post("/test", handler);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe("errorHandler", () => {
  it.each([
    [ValidationError, 400],
    [NotFoundError, 404],
    [ConflictError, 409],
  ])("maps %o to %i with its message", async (ErrorType, status) => {
    const app = appWithRoute(() => {
      throw new ErrorType();
    });

    const res = await request(app).post("/test");

    expect(res.status).toBe(status);
    expect(res.body).toEqual({
      error: { message: new ErrorType().message },
    });
  });

  it("maps subclasses using their parent's status", async () => {
    class UserNotFoundError extends NotFoundError {}
    const app = appWithRoute(() => {
      throw new UserNotFoundError();
    });

    const res = await request(app).post("/test");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { message: "The requested resource was not found" },
    });
  });

  it("hides details of unmapped errors behind a 500", async () => {
    const app = appWithRoute(() => {
      throw new Error("database password is hunter2");
    });

    const res = await request(app).post("/test");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { message: "Internal Server Error" } });
  });

  it("returns 500 for thrown non-Error values", async () => {
    const app = appWithRoute(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- testing defensive handling
      throw "a string";
    });

    const res = await request(app).post("/test");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { message: "Internal Server Error" } });
  });

  it("handles rejected promises from async handlers", async () => {
    const app = appWithRoute(async () => {
      await Promise.resolve();
      throw new ConflictError();
    });

    const res = await request(app).post("/test");

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        message: "The request conflicts with the current state of a resource",
      },
    });
  });

  it("keeps the status of body-parser errors", async () => {
    const app = appWithRoute((_req, res) => {
      res.end();
    });

    const res = await request(app)
      .post("/test")
      .set("content-type", "application/json")
      .send("{not json");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("error.message");
  });
});

describe("notFoundHandler", () => {
  it("responds 404 for unknown routes", async () => {
    const app = appWithRoute((_req, res) => {
      res.end();
    });

    const res = await request(app).get("/missing");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { message: "The requested resource was not found" },
    });
  });
});
