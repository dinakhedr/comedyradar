"use client";

import { useState } from "react";
import { grantAccountAccess } from "@/app/actions/admin-accounts";
import { inputCls } from "@/components/auth/field-classes";
import { SubmitButton } from "@/components/submit-button";
import { ROLE_LABELS } from "@/lib/dashboard";

type Page = { id: string; name: string };
type Kind = "comedian" | "group" | "venue";

const KINDS: { kind: Kind; label: string; pick: string }[] = [
  { kind: "comedian", label: "Comedian", pick: "Pick a comedian…" },
  { kind: "group", label: "Group", pick: "Pick a group…" },
  { kind: "venue", label: "Venue", pick: "Pick a venue…" },
];

const outlineBtn =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-button border-2 border-radar-purple bg-white px-4 text-[15px] font-extrabold text-radar-purple hover:bg-lavender disabled:opacity-70";

/**
 * Admin > Accounts > one account: "Give access to a page" (Dina, 18 Dec 2026).
 * Pick the type of page first (Comedian, Group or Venue), then the page, so groups and venues are as easy
 * to find as comedians. Venues have Managers only, the same as when someone claims a venue.
 */
export function GrantAccessForm({
  accountId,
  ret,
  comedians,
  groups,
  venues,
}: {
  accountId: string;
  ret: string;
  comedians: Page[];
  groups: Page[];
  venues: Page[];
}) {
  const [kind, setKind] = useState<Kind>("comedian");
  const lists: Record<Kind, Page[]> = { comedian: comedians, group: groups, venue: venues };
  const current = KINDS.find((k) => k.kind === kind)!;

  return (
    <form action={grantAccountAccess} className="flex flex-col gap-3.5 rounded-button bg-lavender p-4">
      <input type="hidden" name="id" value={accountId} />
      <input type="hidden" name="ret" value={ret} />
      <h3 className="text-[15px] font-extrabold">Give access to a page</h3>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-extrabold">Type of page</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <label
              key={k.kind}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-button border-2 border-radar-purple px-4 text-[15px] font-extrabold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-radar-purple ${
                kind === k.kind ? "bg-radar-purple text-white" : "bg-white text-radar-purple hover:bg-white/70"
              }`}
            >
              <input
                type="radio"
                name="kind"
                value={k.kind}
                checked={kind === k.kind}
                onChange={() => setKind(k.kind)}
                className="sr-only"
              />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <label htmlFor="acc-grant" className="text-sm font-extrabold">
            {current.label}
          </label>
          <select key={kind} id="acc-grant" name="page" defaultValue="" className={`${inputCls} min-w-0 bg-white`}>
            <option value="">{current.pick}</option>
            {lists[kind].map((p) => (
              <option key={p.id} value={`${kind}:${p.id}`}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex w-40 flex-col gap-1">
          {kind === "venue" ? (
            <>
              <span className="text-sm font-extrabold">Role</span>
              <input type="hidden" name="role" value="manager" />
              <span className="flex min-h-12 items-center rounded-button bg-white/60 px-4 text-base">{ROLE_LABELS.manager}</span>
            </>
          ) : (
            <>
              <label htmlFor="acc-grant-role" className="text-sm font-extrabold">
                Role
              </label>
              <select id="acc-grant-role" name="role" defaultValue="manager" className={`${inputCls} bg-white`}>
                <option value="manager">{ROLE_LABELS.manager}</option>
                <option value="moderator">{ROLE_LABELS.moderator}</option>
              </select>
            </>
          )}
        </div>
        <SubmitButton className={outlineBtn}>Give access</SubmitButton>
      </div>
      {kind === "venue" && <p className="text-xs text-radar-purple/70">Venues have Managers only, the same as when someone claims a venue.</p>}
    </form>
  );
}
