"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Admin Spotlight: the Edit placement pop-up (Dina removed the New placement
 * panel, 20 Dec 2026). The page renders it when the address has ?edit= or
 * ?show=; closing it (Escape, the backdrop or the close link) goes back to
 * the list.
 */
export function SpotlightDialog({
  labelledBy,
  closeHref,
  children,
}: {
  labelledBy: string;
  closeHref: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        router.push(closeHref, { scroll: false });
      }}
      onClick={(e) => {
        if (e.target === ref.current) router.push(closeHref, { scroll: false });
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,560px)] overflow-y-auto rounded-card bg-white p-0 text-radar-purple backdrop:bg-stage-black/55"
    >
      {children}
    </dialog>
  );
}
