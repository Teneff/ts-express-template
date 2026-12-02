import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

describe("loadConfig", () => {
  it("applies defaults for an empty environment", () => {
    expect(loadConfig({})).toEqual({
      PORT: 3000,
      LOG_LEVEL: "info",
      LOG_FORMAT: "json",
      BODY_LIMIT: "100kb",
      SHUTDOWN_TIMEOUT_MS: 10_000,
    });
  });

  it("coerces numeric values from strings", () => {
    const config = loadConfig({ PORT: "8080", SHUTDOWN_TIMEOUT_MS: "500" });

    expect(config.PORT).toBe(8080);
    expect(config.SHUTDOWN_TIMEOUT_MS).toBe(500);
  });

  it("ignores unrelated environment variables", () => {
    expect(loadConfig({ HOME: "/root" })).not.toHaveProperty("HOME");
  });

  it.each([
    ["PORT", "not-a-number"],
    ["PORT", "70000"],
    ["LOG_FORMAT", "text"],
    ["LOG_LEVEL", "verbose"],
    ["BODY_LIMIT", "lots"],
  ])("rejects invalid %s=%s", (key, value) => {
    expect(() => loadConfig({ [key]: value })).toThrow(
      /Invalid environment configuration/,
    );
  });
});
