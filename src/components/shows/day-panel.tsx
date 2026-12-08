"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { CloseIcon } from "../icons";

/**
 * The calendar's day panel (Dina, 2026-12-08): a drawer on the right on desktop,
 * a sheet from the bottom on phones. It is open while the address has ?day=.
 * ✕, Esc or a click on the dark backdrop goes back to the calendar without ?day=.
 */
export function DayPanel({
  closeHref,
  labelId,
  header,
  mover,
  children,
}: {
  closeHref: string;
  labelId: string;
  header: React.ReactNode;
  mover: React.ReactNode;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const closing = useRef(false);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    closing.current = false;
    if (!d.open) d.showModal();
    // The page behind stays still while the panel is open.
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, []);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    dialog.current?.close();
    router.push(closeHref, { scroll: false });
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={labelId}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      className="m-0 mt-auto max-h-[78dvh] w-full max-w-none overflow-hidden rounded-t-[24px] border-t-2 border-plum-line bg-radar-purple p-0 text-white backdrop:bg-black/60 md:mt-0 md:ml-auto md:h-dvh md:max-h-none md:w-[440px] md:rounded-none md:border-t-0 md:border-l-2"
    >
      <div className="flex max-h-[78dvh] flex-col md:h-dvh md:max-h-none">
        <div className="flex shrink-0 flex-col gap-3.5 px-[18px] pt-3 pb-3.5 md:px-6 md:pt-6">
          <span aria-hidden="true" className="mx-auto h-1.5 w-12 rounded-full bg-plum-line md:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">{header}</div>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-button bg-radar-plum hover:bg-plum-line"
            >
              <CloseIcon size={20} />
            </button>
          </div>
          {mover}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[18px] pb-8 md:px-6">{children}</div>
      </div>
    </dialog>
  );
}
