"use client";

import { useActionState } from "react";
import { saveMyVenue, type MyVenueState } from "@/app/actions/venue-manager";
import { LogoPicker } from "@/components/admin/logo-picker";
import { inputCls, labelCls } from "@/components/auth/field-classes";
import { card, yellowBtn } from "@/components/dashboard/ui";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import type { ManagedVenue } from "@/lib/data/dashboard";

function Field({
  name,
  label,
  value,
  placeholder,
  type = "text",
  required = false,
  max = 300,
}: {
  name: string;
  label: string;
  value: string | null;
  placeholder?: string;
  type?: string;
  required?: boolean;
  max?: number;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`mv-${name}`} className={labelCls}>
        {label}
      </label>
      <input
        id={`mv-${name}`}
        name={name}
        type={type}
        required={required}
        maxLength={max}
        placeholder={placeholder}
        defaultValue={value ?? ""}
        className={inputCls}
      />
    </div>
  );
}

/** Edit form for a venue's Manager: everything except the name and city (Dina, 8 Dec 2026). */
export function MyVenueForm({ venue }: { venue: ManagedVenue }) {
  const [state, action] = useActionState<MyVenueState, FormData>(saveMyVenue, {});
  return (
    <form action={action} className={`${card} flex flex-col gap-5`} aria-labelledby="mv-title">
      <h2 id="mv-title" className="text-heading font-extrabold">
        Venue details
      </h2>
      <input type="hidden" name="id" value={venue.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className={labelCls}>Venue name</span>
          <span className="min-h-12 content-center rounded-button bg-lavender px-3 font-bold">{venue.name}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={labelCls}>City</span>
          <span className="min-h-12 content-center rounded-button bg-lavender px-3 font-bold">{venue.city}</span>
        </div>
        <p className="text-sm text-radar-purple/75 sm:col-span-2">
          To change the name or the city, message Comedy Radar at comedyradarnetwork@gmail.com.
        </p>
        <LogoPicker id="mv" current={venue.logo_url} name={venue.name} />
        <Field name="area" label="Area (optional)" value={venue.area} placeholder="e.g. New Cairo, Zamalek" max={60} />
        <Field name="address" label="Address (optional)" value={venue.address} placeholder="Street and building" max={200} />
        <Field name="map_url" label="Google Maps link" value={venue.map_url} placeholder="https://maps.app.goo.gl/…" type="url" required max={500} />
        <Field name="website" label="Website (optional)" value={venue.website} placeholder="https://…" type="url" max={500} />
        <Field name="instagram" label="Instagram (optional)" value={venue.instagram_url} placeholder="https://instagram.com/…" max={300} />
        <Field name="facebook" label="Facebook (optional)" value={venue.facebook_url} placeholder="https://facebook.com/…" max={300} />
      </div>
      {state.ok && (
        <SuccessNote key={state.attempt}>
          Saved. The venue page shows the changes now.
        </SuccessNote>
      )}
      {state.message && (
        <ErrorNote key={state.attempt} stay>
          {state.message}
        </ErrorNote>
      )}
      <SubmitButton className={`${yellowBtn} self-start px-6`}>Save venue</SubmitButton>
    </form>
  );
}
