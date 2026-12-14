"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { inputCls } from "@/components/auth/field-classes";
import type { CityOption } from "@/lib/data/my-shows";
import { filterCityGroups } from "@/lib/city-search";

/**
 * Pick a city by typing part of its name (or its country's name). The list
 * keeps the country headings (Egypt first, then A-Z) like the old dropdown.
 * Sends `name` = the city id, like the old select did.
 */
export function CityPicker({
  id,
  name,
  byCountry,
  value,
  onChange,
  describedBy,
  invalid,
}: {
  id: string;
  name: string;
  byCountry: [string, CityOption[]][];
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
  invalid?: boolean;
}) {
  const listId = useId();
  const selected = useMemo(() => byCountry.flatMap(([, l]) => l).find((c) => c.id === value) ?? null, [byCountry, value]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const groups = useMemo(() => filterCityGroups(byCountry, q), [byCountry, q]);
  // One flat list for the arrow keys; headings are skipped.
  const flat = useMemo(() => groups.flatMap(([, l]) => l), [groups]);

  // Keep the highlighted city in view while moving with the arrow keys.
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  const pick = (c: CityOption) => {
    onChange(c.id);
    setQ("");
    setOpen(false);
  };

  // While the menu is closed the box shows the chosen city; typing searches.
  const shown = open ? q : selected ? selected.name : "";
  let i = -1;

  return (
    <div className="relative">
      <input type="hidden" name={name} value={value} />
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && flat[active] ? `${listId}-${active}` : undefined}
          aria-describedby={describedBy}
          aria-invalid={invalid ? true : undefined}
          placeholder={selected ? selected.name : "Type a city"}
          value={shown}
          onFocus={() => {
            setOpen(true);
            setActive(Math.max(0, flat.findIndex((c) => c.id === value)));
          }}
          onBlur={() => {
            setOpen(false);
            setQ("");
          }}
          onChange={(ev) => {
            setQ(ev.target.value);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={(ev) => {
            if (ev.key === "ArrowDown") {
              ev.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, flat.length - 1));
            } else if (ev.key === "ArrowUp") {
              ev.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (ev.key === "Enter") {
              // Enter picks the highlighted city instead of sending the form.
              if (open) {
                ev.preventDefault();
                if (flat[active]) pick(flat[active]);
              }
            } else if (ev.key === "Escape") {
              setQ("");
              setOpen(false);
            }
          }}
          className={`${inputCls} appearance-none pr-12`}
        />
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-radar-purple">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </span>
      </div>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Cities"
          className="absolute z-20 mt-1 max-h-80 w-full min-w-56 overflow-y-auto rounded-button border-2 border-radar-purple/25 bg-white py-1 text-radar-purple shadow-lg"
        >
          {flat.length === 0 ? (
            <p className="px-4 py-3 text-sm font-bold">No city found with this name.</p>
          ) : (
            groups.map(([country, list]) => (
              <div key={country} role="group" aria-label={country}>
                <p aria-hidden="true" className="px-3 pt-2 pb-1 text-xs font-extrabold tracking-wide text-radar-purple/60 uppercase">
                  {country}
                </p>
                {list.map((c) => {
                  i += 1;
                  const n = i;
                  return (
                    <div
                      key={c.id}
                      id={`${listId}-${n}`}
                      role="option"
                      aria-selected={c.id === value}
                      // mousedown, so the pick happens before the box loses focus.
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        pick(c);
                      }}
                      onMouseEnter={() => setActive(n)}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 py-1.5 pr-3 pl-6 ${n === active ? "bg-lavender" : ""}`}
                    >
                      <span className="min-w-0 flex-1 font-bold break-words">{c.name}</span>
                      {c.id === value && (
                        <span aria-hidden="true" className="shrink-0 font-extrabold text-[#157A3F]">
                          ✓
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
