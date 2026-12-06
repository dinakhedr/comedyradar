import { describe, expect, it } from "vitest";
import { deviceSkipped, gaOptOutScript, hasAuthCookie, skipsCounting } from "./no-count";

describe("no-count", () => {
  it("skips a device marked Don't count", () => {
    expect(skipsCounting("a=b; cr-no-count=1")).toBe(true);
    expect(deviceSkipped("cr-no-count=1")).toBe(true);
    expect(deviceSkipped("cr-no-count=0")).toBe(false);
  });
  it("skips while the super admin is signed in", () => {
    expect(skipsCounting("cr-staff=1; x=y")).toBe(true);
    expect(deviceSkipped("cr-staff=1")).toBe(false);
  });
  it("counts everyone else", () => {
    expect(skipsCounting(null)).toBe(false);
    expect(skipsCounting("")).toBe(false);
    expect(skipsCounting("xcr-staff=1")).toBe(false);
  });
  it("spots a Supabase sign-in cookie", () => {
    expect(hasAuthCookie("sb-lkhr-auth-token=base64-abc")).toBe(true);
    expect(hasAuthCookie("a=1; sb-lkhr-auth-token.0=abc")).toBe(true);
    expect(hasAuthCookie("cr-no-count=1")).toBe(false);
    expect(hasAuthCookie(null)).toBe(false);
  });
  it("GA opt-out script turns GA off only for uncounted browsers", () => {
    const run = (cookie: string) => {
      const win: Record<string, unknown> = {};
      new Function("window", "document", gaOptOutScript("G-TEST"))(win, { cookie });
      return win["ga-disable-G-TEST"] === true;
    };
    expect(run("cr-no-count=1")).toBe(true);
    expect(run("a=1; cr-staff=1")).toBe(true);
    expect(run("a=1")).toBe(false);
  });
});
