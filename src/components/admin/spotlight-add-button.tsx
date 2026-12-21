"use client";

import Link from "next/link";
import { useRef } from "react";
import { quickAddPlacement } from "@/app/actions/admin-spotlight";
import { CloseIcon, StarIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";

const iconBtn =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button text-radar-purple hover:bg-lavender";

/**
 * Star in Admin > Shows and tours (Dina, 20 Dec 2026): asks "Add to the Spotlight?" in a
 * pop-up on this page. On yes the show is added straight away (free, from now until the
 * show starts) and the Spotlight list opens. No form panel on the Spotlight page.
 */
export function SpotlightAddButton({
  id,
  title,
  when,
  on = false,
}: {
  id: string;
  title: string;
  when: string;
  /** Already in the Spotlight (now or later): a filled star that opens the Spotlight page. */
  on?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = `sp-add-${id}`;
  const close = () => ref.current?.close();

  if (on)
    return (
      <Link
        href="/admin/spotlight"
        className={iconBtn}
        aria-label={`${title} is in the Spotlight. Open Spotlight`}
        title="In the Spotlight. Click to open Spotlight"
      >
        <StarIcon filled />
      </Link>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={iconBtn}
        aria-label={`Add ${title} to the Spotlight`}
        title="Add to the Spotlight"
      >
        <StarIcon />
      </button>
      <dialog
        ref={ref}
        aria-labelledby={headingId}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        className="m-auto w-[min(100%-2rem,480px)] rounded-card bg-white p-0 text-left text-radar-purple backdrop:bg-stage-black/55"
      >
        <form action={quickAddPlacement} className="flex flex-col gap-4 p-5 md:p-6">
          <input type="hidden" name="show_id" value={id} />
          <div className="flex items-center justify-between gap-2">
            <h2 id={headingId} className="text-heading font-extrabold">
              Add to the Spotlight?
            </h2>
            <button type="button" onClick={close} className={iconBtn} aria-label="Close" title="Close">
              <CloseIcon size={20} />
            </button>
          </div>
          <div className="rounded-button bg-lavender p-3">
            <p className="font-extrabold break-words">{title}</p>
            <p className="text-sm text-radar-purple/75">{when}</p>
          </div>
          <p className="text-sm text-radar-purple/80">
            It goes in the homepage Spotlight now, free, and comes off when the show starts. You can change the dates or
            payment later in Spotlight.
          </p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton className="inline-flex min-h-11 items-center justify-center gap-2 rounded-button bg-spotlight-yellow px-6 text-[15px] font-extrabold text-radar-purple hover:bg-spotlight-yellow/80 disabled:opacity-70">
              Add to the Spotlight
            </SubmitButton>
            <button
              type="button"
              onClick={close}
              className="inline-flex min-h-11 items-center justify-center rounded-button border-2 border-radar-purple px-4 text-[15px] font-extrabold text-radar-purple hover:bg-lavender"
            >
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
