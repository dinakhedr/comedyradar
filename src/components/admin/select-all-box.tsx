"use client";

import { useEffect, useRef } from "react";

/**
 * Header checkbox for a table whose row checkboxes are tied to a form by its
 * id (`<input name="ids" form={formId}>`). Ticks or unticks every row, and
 * shows a dash when only some rows are ticked.
 */
export function SelectAllBox({ formId, label = "Tick all" }: { formId: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);

  const boxes = () =>
    Array.from(document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="ids"]`)).filter(
      (b) => b.getAttribute("form") === formId && !b.disabled,
    );

  useEffect(() => {
    const sync = () => {
      const all = boxes();
      const on = all.filter((b) => b.checked).length;
      const me = ref.current;
      if (!me) return;
      me.checked = all.length > 0 && on === all.length;
      me.indeterminate = on > 0 && on < all.length;
      me.disabled = all.length === 0;
    };
    sync();
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      if (t && t !== ref.current && t.name === "ids" && t.getAttribute("form") === formId) sync();
    };
    document.addEventListener("change", onChange);
    // A form reset (e.g. after a bulk action) clears the rows without a change event.
    const form = document.getElementById(formId);
    const onReset = () => setTimeout(sync, 0);
    form?.addEventListener("reset", onReset);
    return () => {
      document.removeEventListener("change", onChange);
      form?.removeEventListener("reset", onReset);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formId]);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      onChange={(e) => {
        const on = e.target.checked;
        for (const b of boxes()) b.checked = on;
        e.target.indeterminate = false;
      }}
      className="mt-1 h-5 w-5 accent-radar-purple"
    />
  );
}
