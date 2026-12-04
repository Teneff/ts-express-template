import { describe, expect, it } from "vitest";
import { loadApp } from "./app.ts";

describe("loadApp", () => {
  it("applies defaults for an empty environment", () => {
    expect(loadApp({})).toEqual({
      port: 3000,
      logLevel: "info",
      logFormat: "json",
      bodyLimit: "100kb",
      shutdownTimeoutMs: 10_000,
    });
  });

  it("coerces numeric values from strings", () => {
    const app = loadApp({ PORT: "8080", SHUTDOWN_TIMEOUT_MS: "500" });

    expect(app.port).toBe(8080);
    expect(app.shutdownTimeoutMs).toBe(500);
  });

  it("ignores unrelated environment variables", () => {
    expect(loadApp({ HOME: "/root" })).not.toHaveProperty("HOME");
  });

  it.each([
    ["PORT", "not-a-number"],
    ["PORT", "70000"],
    ["LOG_FORMAT", "text"],
    ["LOG_LEVEL", "verbose"],
    ["BODY_LIMIT", "lots"],
  ])("rejects invalid %s=%s", (key, value) => {
    expect(() => loadApp({ [key]: value })).toThrow(
      /Invalid environment configuration/,
    );
  });
});
