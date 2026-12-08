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

import { accountRoleLabel, cleanPhone, emailMatches } from "./admin-accounts";

describe("account page helpers", () => {
  it("cleans phone numbers", () => {
    expect(cleanPhone(" +20 100  000 0000 ")).toBe("+20 100 000 0000");
    expect(cleanPhone("")).toBe("");
    expect(cleanPhone("call me")).toBeNull();
    expect(cleanPhone("1".repeat(31))).toBeNull();
  });
  it("matches the typed email ignoring case and spaces", () => {
    expect(emailMatches(" Sara@Example.com ", "sara@example.com")).toBe(true);
    expect(emailMatches("sara@example.co", "sara@example.com")).toBe(false);
    expect(emailMatches("", null)).toBe(false);
  });
  it("labels what an account is from its pages", () => {
    expect(accountRoleLabel("manager")).toBe("Manager");
    expect(accountRoleLabel("moderator")).toBe("Moderator");
    expect(accountRoleLabel("weird")).toBe("Member");
  });
});
