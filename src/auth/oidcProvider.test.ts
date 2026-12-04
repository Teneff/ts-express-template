import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveProvider } from "./oidcProvider.ts";

const discoveryUrl = "https://idp.test/.well-known/openid-configuration";

function stubFetch(response: Response | Error) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(() =>
      response instanceof Error
        ? Promise.reject(response)
        : Promise.resolve(response),
    );
}

describe("resolveProvider", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses an explicit issuer without fetching anything", async () => {
    const fetchSpy = stubFetch(new Error("no network"));

    const provider = await resolveProvider({
      issuer: "https://idp.test",
      jwksUri: "https://idp.test/jwks",
    });

    expect(provider.issuer).toBe("https://idp.test");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("reads the issuer from the discovery document", async () => {
    const fetchSpy = stubFetch(
      Response.json({
        issuer: "https://idp.test",
        jwks_uri: "https://idp.test/jwks",
        token_endpoint: "https://idp.test/token",
      }),
    );

    const provider = await resolveProvider({ discoveryUrl });

    expect(provider.issuer).toBe("https://idp.test");
    expect(fetchSpy).toHaveBeenCalledWith(discoveryUrl, expect.anything());
  });

  it("fails when the discovery document can't be fetched", async () => {
    stubFetch(new TypeError("fetch failed"));

    await expect(resolveProvider({ discoveryUrl })).rejects.toThrow(
      `Could not fetch the OIDC discovery document from ${discoveryUrl}`,
    );
  });

  it("fails when the discovery document responds with an error", async () => {
    stubFetch(new Response("Not Found", { status: 404 }));

    await expect(resolveProvider({ discoveryUrl })).rejects.toThrow(
      /responded with 404/,
    );
  });

  it.each([
    ["is not JSON", new Response("<html>")],
    ["lacks jwks_uri", Response.json({ issuer: "https://idp.test" })],
  ])("fails when the discovery document %s", async (_case, response) => {
    stubFetch(response);

    await expect(resolveProvider({ discoveryUrl })).rejects.toThrow(
      /is invalid/,
    );
  });
});
