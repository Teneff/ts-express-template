import { Router } from "express";

export const HEALTH_PATHS = ["/healthz", "/readyz"];

/**
 * `/healthz` — liveness: the process is up and serving requests.
 * `/readyz`  — readiness: the service can do useful work (extend `isReady` with dependency checks).
 */
export function healthRouter({ isReady }: { isReady: () => boolean }): Router {
  const router = Router();

  router.get("/healthz", (_req, res) => {
    res.json({ status: "ok" });
  });

  router.get("/readyz", (_req, res) => {
    const ready = isReady();
    res
      .status(ready ? 200 : 503)
      .json({ status: ready ? "ok" : "unavailable" });
  });

  return router;
}
