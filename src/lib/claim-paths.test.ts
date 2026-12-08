import { describe, expect, it } from "vitest";
import { CLAIM_PATHS, claimHeading, publicPagePath } from "./claim-paths";

describe("claim paths", () => {
  it("links each kind of page", () => {
    expect(publicPagePath("venue", "the-room-cairo")).toBe("/venues/the-room-cairo");
    expect(publicPagePath("group", "fekr")).toBe("/groups/fekr");
    expect(CLAIM_PATHS.account.claim("venue", "the-room-cairo")).toBe("/account/claims/venue/the-room-cairo");
  });
  it("names the claim by page type", () => {
    expect(claimHeading("venue")).toBe("Claim a venue");
    expect(claimHeading("group", "organiser")).toBe("Claim an organiser");
    expect(claimHeading("group", "club")).toBe("Claim a club");
    expect(claimHeading("comedian")).toBe("Claim a comedian");
  });
});
