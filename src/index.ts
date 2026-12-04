import { app } from "./app.ts";
import { config } from "./config/index.ts";
import { logger } from "./logger.ts";
import { setReady } from "./readiness.ts";

let shuttingDown = false;

const server = app.listen(config.app.port, (error) => {
  if (error) {
    logger.fatal({ err: error }, "Failed to start server");
    process.exit(1);
  }
  logger.info({ port: config.app.port }, "Server listening");
});

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  setReady(false);
  logger.info({ signal }, "Shutting down");

  const forceExit = setTimeout(() => {
    logger.error(
      { timeoutMs: config.app.shutdownTimeoutMs },
      "Graceful shutdown timed out, forcing exit",
    );
    process.exit(1);
  }, config.app.shutdownTimeoutMs);
  forceExit.unref();

  // Stop accepting new connections and let in-flight requests finish.
  server.close((error) => {
    if (error) {
      logger.error({ err: error }, "Error while closing server");
      process.exit(1);
    }
    logger.info("Server closed");
    process.exit(0);
  });
  server.closeIdleConnections();
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
