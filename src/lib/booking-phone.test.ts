import { describe, expect, it } from "vitest";
import { bookingMessage, bookingWays, callHref, cleanBookingPhone, formatBookingPhone, whatsappHref } from "./booking-phone";

describe("cleanBookingPhone", () => {
  it("reads Egyptian numbers typed in different ways", () => {
    for (const v of ["010 1234 5678", "01012345678", "+20 10 1234 5678", "0020 10 1234 5678", "201012345678", "10 1234 5678", "010-1234-5678", "(010) 1234 5678"]) {
      expect(cleanBookingPhone(v)).toBe("201012345678");
    }
  });
  it("keeps numbers from other countries when they have a code", () => {
    expect(cleanBookingPhone("+971 50 123 4567")).toBe("971501234567");
    expect(cleanBookingPhone("00971501234567")).toBe("971501234567");
  });
  it("is null when empty and invalid for junk", () => {
    expect(cleanBookingPhone("  ")).toBeNull();
    expect(cleanBookingPhone("call me")).toBe("invalid");
    expect(cleanBookingPhone("123")).toBe("invalid");
    expect(cleanBookingPhone("010 1234")).toBe("invalid");
    expect(cleanBookingPhone("+20 10 1234 5678 999")).toBe("invalid");
  });
});

describe("formatBookingPhone", () => {
  it("shows Egyptian numbers the local way and others with +", () => {
    expect(formatBookingPhone("201012345678")).toBe("010 1234 5678");
    expect(formatBookingPhone("971501234567")).toBe("+971501234567");
  });
});

describe("links and message", () => {
  it("builds WhatsApp and call links", () => {
    expect(callHref("201012345678")).toBe("tel:+201012345678");
    expect(whatsappHref("201012345678", "Hi! A & B")).toBe("https://wa.me/201012345678?text=Hi!%20A%20%26%20B");
  });
  it("writes the booking message in Cairo time", () => {
    // 18 Dec 2026, 18:00 UTC = 8:00 PM in Cairo
    expect(bookingMessage("No Pressure VOL.3", "2026-12-18T18:00:00Z")).toBe(
      "Hi! I'd like to book for No Pressure VOL.3 on Fri 18 Dec, 8:00 PM. I found it on Comedy Radar.",
    );
  });
  it("names the ways to book", () => {
    expect(bookingWays(true, true)).toBe("WhatsApp or call");
    expect(bookingWays(true, false)).toBe("WhatsApp");
    expect(bookingWays(false, true)).toBe("Call");
  });
});
