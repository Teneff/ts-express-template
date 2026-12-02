import { Router } from "express";

export const HEALTH_PATHS = ["/health", "/ready"];

/**
 * `/health` — liveness: the process is up and serving requests.
 * `/ready`  — readiness: the service can do useful work (extend `isReady` with dependency checks).
 */
export function healthRouter({ isReady }: { isReady: () => boolean }): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  router.get("/ready", (_req, res) => {
    const ready = isReady();
    res
      .status(ready ? 200 : 503)
      .json({ status: ready ? "ok" : "unavailable" });
  });

  return router;
}
