import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { formatDuration, gaError, pageLabel, parseGaKey, parseGaReports, parsePropertyId } from "./ga";

const pem = generateKeyPairSync("rsa", { modulusLength: 1024 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const file = JSON.stringify({ type: "service_account", client_email: "robot@x.iam.gserviceaccount.com", private_key: pem });

describe("parseGaKey", () => {
  it("reads the pasted JSON file", () => {
    expect(parseGaKey(file)?.client_email).toBe("robot@x.iam.gserviceaccount.com");
  });
  it("reads base64 and escaped newlines", () => {
    const escaped = file.replace(/\\n/g, "\\\\n");
    expect(parseGaKey(escaped)?.private_key).toContain("\n");
    expect(parseGaKey(Buffer.from(file).toString("base64"))?.private_key).toBe(pem);
  });
  it("rejects junk", () => {
    expect(parseGaKey("")).toBeNull();
    expect(parseGaKey("hello")).toBeNull();
    expect(parseGaKey('{"client_email":"a"}')).toBeNull();
  });
});

describe("parsePropertyId", () => {
  it("accepts the number only", () => {
    expect(parsePropertyId(" 123456789 ")).toBe("123456789");
    expect(parsePropertyId("properties/123456789")).toBe("123456789");
    expect(parsePropertyId("G-ABC123")).toBeNull();
  });
});

describe("parseGaReports", () => {
  it("reads totals, channels and pages", () => {
    const r = parseGaReports({
      reports: [
        { rows: [{ metricValues: [{ value: "40" }, { value: "55" }, { value: "120" }, { value: "84.6" }] }] },
        { rows: [{ dimensionValues: [{ value: "Organic Social" }], metricValues: [{ value: "30" }] }, { dimensionValues: [{ value: "(not set)" }], metricValues: [{ value: "2" }] }] },
        { rows: [{ dimensionValues: [{ value: "/" }], metricValues: [{ value: "70" }] }] },
      ],
    });
    expect(r).toEqual({ users: 40, sessions: 55, views: 120, avgSeconds: 85, channels: [{ key: "Organic Social", value: 30 }], pages: [{ key: "/", value: 70 }] });
  });
  it("handles an empty period and bad answers", () => {
    expect(parseGaReports({ reports: [{}, {}, {}] })?.users).toBe(0);
    expect(parseGaReports(null)).toBeNull();
  });
});

describe("labels", () => {
  it("formats durations and pages", () => {
    expect(formatDuration(40)).toBe("40s");
    expect(formatDuration(85)).toBe("1m 25s");
    expect(formatDuration(120)).toBe("2m");
    expect(pageLabel("/")).toBe("Homepage");
    expect(pageLabel("/shows")).toBe("/shows");
  });
  it("never echoes long secrets in errors", () => {
    expect(gaError(500, { error: { message: `bad ${"a".repeat(50)}` } })).not.toContain("a".repeat(40));
    expect(gaError(403, null)).toContain("Viewer");
  });
});
