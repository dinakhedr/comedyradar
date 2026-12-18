"use client";

import { useState } from "react";

/** A button that copies a link, for the next show card on the dashboard overview. */
export function CopyButton({ url, label, icon, className }: { url: string; label: string; icon?: React.ReactNode; className: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {icon}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
