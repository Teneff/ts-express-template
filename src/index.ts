import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createLogger } from "./logger.ts";

const config = loadConfig();
const logger = createLogger(config);

let shuttingDown = false;
const app = createApp({ logger, isReady: () => !shuttingDown });

const server = app.listen(config.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, "Failed to start server");
    process.exit(1);
  }
  logger.info({ port: config.PORT }, "Server listening");
});

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");

  const forceExit = setTimeout(() => {
    logger.error(
      { timeoutMs: config.SHUTDOWN_TIMEOUT_MS },
      "Graceful shutdown timed out, forcing exit",
    );
    process.exit(1);
  }, config.SHUTDOWN_TIMEOUT_MS);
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
