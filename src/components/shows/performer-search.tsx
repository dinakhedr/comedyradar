"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { filterPerformers } from "@/lib/performer-search";
import { ChevronDown, SearchIcon } from "../icons";
import type { NavOption } from "./nav-controls";
import { useFilterNav } from "./filter-nav";

const MAX_SHOWN = 50;

/**
 * Public Performer filter you can type in (Dina, 2026-12-08): the box shows the
 * picked name; typing lists matching comedians and groups; picking one opens its address.
 * The first option is "Performer: All" (value "").
 */
export function PerformerSearch({ id, value, options, className = "" }: { id: string; value: string; options: NavOption[]; className?: string }) {
  const router = useRouter();
  const nav = useFilterNav();
  const listId = useId();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const all = options.find((o) => o.value === "");
  const people = useMemo(() => options.filter((o) => o.value !== "").map((o) => ({ ...o, name: o.label })), [options]);
  const selected = people.find((o) => o.value === value) ?? null;
  const matches = useMemo(() => {
    const hits = filterPerformers(people, q).slice(0, MAX_SHOWN);
    return q || !all ? hits : [{ ...all, name: all.label }, ...hits];
  }, [people, q, all]);

  const pick = (o: NavOption) => {
    setQ("");
    setOpen(false);
    if (o.value === value) return;
    if (nav) nav.go(o.href);
    else start(() => router.push(o.href, { scroll: false }));
  };

  const shown = open ? q : (selected?.label ?? "");

  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        Performer
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${listId}-${active}` : undefined}
        aria-busy={pending || undefined}
        placeholder={selected ? "Search a name" : "Performer: All"}
        value={shown}
        onFocus={() => {
          setOpen(true);
          setActive(0);
        }}
        onBlur={() => setOpen(false)}
        onChange={(ev) => {
          setQ(ev.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(ev) => {
          if (ev.key === "ArrowDown") {
            ev.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (ev.key === "ArrowUp") {
            ev.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (ev.key === "Enter") {
            ev.preventDefault();
            if (open && matches[active]) pick(matches[active]);
          } else if (ev.key === "Escape") {
            setQ("");
            setOpen(false);
          }
        }}
        className={`min-h-11 w-full rounded-button border-2 bg-radar-purple py-2 pr-9 pl-4 text-[15px] font-bold text-white placeholder:text-white hover:border-spotlight-yellow focus:border-spotlight-yellow focus:outline-none ${
          selected ? "border-spotlight-yellow" : "border-plum-line"
        } ${pending ? "opacity-60" : ""}`}
      />
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-spotlight-yellow">
        {open ? <SearchIcon size={16} /> : <ChevronDown />}
      </span>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Comedians and groups"
          className="absolute z-30 mt-1 max-h-80 w-full min-w-[240px] overflow-y-auto rounded-button border-2 border-plum-line bg-radar-purple py-1 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-4 py-3 text-sm font-bold text-lavender-text">No comedian or group with this name.</li>
          ) : (
            matches.map((o, i) => (
              <li
                key={o.value || "all"}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.value === value}
                // mousedown, so the pick happens before the box loses focus.
                onMouseDown={(ev) => {
                  ev.preventDefault();
                  pick(o);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer items-center gap-2 px-4 py-1.5 text-[15px] ${i === active ? "bg-radar-plum" : ""}`}
              >
                <span className="min-w-0 flex-1 font-bold break-words">{o.label}</span>
                {o.group && <span className="shrink-0 text-xs text-lavender-text">{o.group === "Groups" ? "group" : "comedian"}</span>}
                {o.value === value && (
                  <span aria-hidden="true" className="shrink-0 font-extrabold text-spotlight-yellow">
                    ✓
                  </span>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
