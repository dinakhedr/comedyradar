"use client";

import { useEffect } from "react";
import { GA_ID } from "@/lib/analytics-events";
import { STAFF_COOKIE } from "@/lib/no-count";

/**
 * Rendered only for the signed-in super admin: marks this browser session so
 * her visits are not counted (our counters and Google Analytics). Sign out removes it.
 */
export function StaffMark() {
  useEffect(() => {
    document.cookie = `${STAFF_COOKIE}=1; path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    if (GA_ID) (window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`] = true;
  }, []);
  return null;
}
