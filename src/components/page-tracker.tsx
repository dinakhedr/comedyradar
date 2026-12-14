"use client";

import { useEffect } from "react";
import type { StatKind } from "@/lib/page-stats";

/**
 * How the visitor reached the site: the first page's referrer and utm_source,
 * kept for the browser tab so later pages in the same visit report them too.
 */
function landing(): { ref: string; utm: string } {
  const key = "cr-landing";
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch {
    // storage blocked
  }
  let utm = "";
  try {
    utm = new URLSearchParams(location.search).get("utm_source") ?? "";
  } catch {
    // ignore
  }
  const value = { ref: document.referrer.slice(0, 300), utm: utm.slice(0, 40) };
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked
  }
  return value;
}

export function sendStat(kind: StatKind, id: string) {
  const body = JSON.stringify({ kind, id, ...landing() });
  try {
    if (
      navigator.sendBeacon?.(
        "/api/track",
        new Blob([body], { type: "application/json" }),
      )
    )
      return;
  } catch {
    // fall through to fetch
  }
  fetch("/api/track", {
    method: "POST",
    body,
    keepalive: true,
    headers: { "content-type": "application/json" },
  }).catch(() => {});
}

/** Counts one view of a public page, once per browser tab session. */
export function TrackView({ kind, id }: { kind: StatKind; id: string }) {
  useEffect(() => {
    const key = `cr-view:${kind}:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // storage blocked: still count
    }
    sendStat(kind, id);
  }, [kind, id]);
  return null;
}

/** Counts clicks on any "Get tickets" link marked with data-ticket-show="<show id>". */
export function TicketClickTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.(
        "a[data-ticket-show]",
      );
      const id = link?.getAttribute("data-ticket-show");
      // Booking by phone: WhatsApp and Call taps are counted per way (data-ticket-via).
      const via = link?.getAttribute("data-ticket-via");
      if (id) sendStat(via === "whatsapp" ? "whatsapp_click" : via === "call" ? "call_click" : "ticket_click", id);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
