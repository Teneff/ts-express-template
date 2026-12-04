import { describe, expect, it } from "vitest";
import { resolveRoles } from "./resolveRoles.ts";

const noMapping = { claim: "roles", mapping: new Map() };

const mapping = {
  claim: "roles",
  mapping: new Map([
    ["idp-admins", ["admin", "user"]],
    ["idp-users", ["user"]],
  ]),
};

describe("resolveRoles", () => {
  it("uses provider roles as they are without a mapping", () => {
    expect(resolveRoles({ roles: ["a", "b"] }, noMapping)).toEqual(["a", "b"]);
  });

  it("maps provider roles and drops the ones the mapping doesn't list", () => {
    expect(
      resolveRoles({ roles: ["idp-admins", "idp-users", "other"] }, mapping),
    ).toEqual(["admin", "user"]);
  });

  it("has no roles when the claim is missing or not a list", () => {
    expect(resolveRoles({}, noMapping)).toEqual([]);
    expect(resolveRoles({ roles: 42 }, noMapping)).toEqual([]);
    expect(resolveRoles({ roles: { admin: true } }, noMapping)).toEqual([]);
  });

  it("splits a space- or comma-separated string claim", () => {
    expect(resolveRoles({ roles: "a b,c, d" }, noMapping)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("ignores entries that are not strings", () => {
    expect(resolveRoles({ roles: ["a", 1, null, "", "b"] }, noMapping)).toEqual(
      ["a", "b"],
    );
  });

  it("reads nested claims by dot path", () => {
    expect(
      resolveRoles(
        { realm_access: { roles: ["a"] } },
        { ...noMapping, claim: "realm_access.roles" },
      ),
    ).toEqual(["a"]);
    expect(
      resolveRoles(
        { realm_access: null },
        { ...noMapping, claim: "realm_access.roles" },
      ),
    ).toEqual([]);
  });

  it("prefers a claim whose name contains dots over the dot path", () => {
    const claim = "https://example.com/roles";

    expect(resolveRoles({ [claim]: ["a"] }, { ...noMapping, claim })).toEqual([
      "a",
    ]);
  });

  it("does not read inherited properties", () => {
    expect(
      resolveRoles({}, { ...noMapping, claim: "constructor.name" }),
    ).toEqual([]);
  });
});
