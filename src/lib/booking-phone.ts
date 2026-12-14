/**
 * Booking by phone (Dina, 2026-12-09): some shows take bookings by mobile number
 * (WhatsApp and/or calls) instead of a ticket link. The number is stored as digits
 * with the country code, e.g. "201012345678" for 010 1234 5678 in Egypt.
 */

/** Egypt, the default when a number is typed the local way (starting with 0). */
export const DEFAULT_COUNTRY_CODE = "20";

/**
 * A typed number → digits with country code, null when empty, "invalid" otherwise.
 * "010 1234 5678", "+20 10 1234 5678", "0020 10..." and "201012345678" all give "201012345678".
 * Numbers from other countries need their code: "+971 50 123 4567".
 */
export function cleanBookingPhone(raw: string): string | null | "invalid" {
  const v = raw.trim();
  if (!v) return null;
  if (/[^\d\s()+.\-]/.test(v)) return "invalid";
  let digits = v.replace(/\D/g, "");
  if (v.startsWith("+")) {
    // already international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = DEFAULT_COUNTRY_CODE + digits.slice(1);
  } else if (!digits.startsWith(DEFAULT_COUNTRY_CODE) && digits.length <= 10) {
    // "10 1234 5678": an Egyptian number without its leading 0.
    digits = DEFAULT_COUNTRY_CODE + digits;
  }
  if (!/^[1-9]\d{7,14}$/.test(digits)) return "invalid";
  // Egyptian mobiles: 20 + 10 digits starting with 1 (010, 011, 012, 015).
  if (digits.startsWith("20") && digits.length !== 12 && digits.length !== 11) return "invalid";
  return digits;
}

/** How the number is shown: "010 1234 5678" for Egypt, "+971 501234567" for elsewhere. */
export function formatBookingPhone(digits: string): string {
  if (digits.startsWith("20") && digits.length === 12) {
    const local = `0${digits.slice(2)}`;
    return `${local.slice(0, 3)} ${local.slice(3, 7)} ${local.slice(7)}`;
  }
  if (digits.startsWith("20")) return `0${digits.slice(2)}`;
  return `+${digits}`;
}

/** What goes back in the form box when editing: the same as on the site. */
export const phoneForInput = formatBookingPhone;

/** Short date and time in Cairo for the WhatsApp message: "Thu 18 Dec, 8:00 PM". */
export function bookingWhen(iso: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", weekday: "short", day: "numeric", month: "short" }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hour: "numeric", minute: "2-digit" }).format(d);
  return `${day.replace(/,/g, "")}, ${time}`;
}

/** The message WhatsApp opens with, ready to send. */
export function bookingMessage(title: string, startsIso: string): string {
  return `Hi! I'd like to book for ${title} on ${bookingWhen(startsIso)}. I found it on Comedy Radar.`;
}

/** WhatsApp click-to-chat link with the message typed in. */
export function whatsappHref(digits: string, message: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Tap to call. */
export function callHref(digits: string): string {
  return `tel:+${digits}`;
}

/** "WhatsApp or call", "WhatsApp", "Call": for captions and notes. */
export function bookingWays(whatsapp: boolean, calls: boolean): string {
  if (whatsapp && calls) return "WhatsApp or call";
  return whatsapp ? "WhatsApp" : "Call";
}
