import { Router } from "express";
import { isReady } from "../readiness.ts";

export const HEALTH_PATHS = ["/health", "/ready"];

/**
 * `/health` — liveness: the process is up and serving requests.
 * `/ready`  — readiness: the service can do useful work (extend `isReady` with dependency checks).
 */
export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

healthRouter.get("/ready", (_req, res) => {
  const ready = isReady();
  res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable" });
});
