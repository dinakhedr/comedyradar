import { describe, expect, it } from "vitest";
import { checkDisplayName, dashboardHome } from "./account-forms";

describe("checkDisplayName", () => {
  it("accepts a normal name", () => expect(checkDisplayName("Sara Ali")).toBeNull());
  it("refuses an empty or one-letter name", () => {
    expect(checkDisplayName("")).not.toBeNull();
    expect(checkDisplayName("  S ")).not.toBeNull();
  });
  it("refuses a very long name", () => expect(checkDisplayName("x".repeat(81))).not.toBeNull());
});

describe("dashboardHome", () => {
  it("sends members without pages to their account", () =>
    expect(dashboardHome({ profiles: 0, invites: 0, isSuperAdmin: false })).toBe("/account"));
  it("keeps creators, invited people and the super admin on the dashboard", () => {
    expect(dashboardHome({ profiles: 1, invites: 0, isSuperAdmin: false })).toBe("/dashboard");
    expect(dashboardHome({ profiles: 0, invites: 1, isSuperAdmin: false })).toBe("/dashboard");
    expect(dashboardHome({ profiles: 0, invites: 0, isSuperAdmin: true })).toBe("/dashboard");
  });
});
