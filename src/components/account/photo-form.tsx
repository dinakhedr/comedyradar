"use client";

import { useActionState } from "react";
import { updateMyPhoto, type PhotoState } from "@/app/actions/account";
import { FormMessage, primaryBtn } from "@/components/auth/fields";
import { PhotoCropField } from "@/components/profiles/photo-crop-field";
import { SubmitButton } from "@/components/submit-button";

/** Add, change or remove the photo on your account (/account). It shows in the header menu. */
export function PhotoForm({ photo }: { photo: string | null }) {
  const [state, action, pending] = useActionState<PhotoState, FormData>(updateMyPhoto, {});
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <PhotoCropField
        name="photo"
        label="Profile photo"
        optional
        removable={Boolean(photo)}
        current={photo}
        hint="JPG, PNG or WebP. You can pick the square to show after choosing it."
        error={state.error}
      />
      <FormMessage message={state.error ? undefined : state.message} tone={state.ok ? "ok" : "error"} />
      <SubmitButton type="submit" disabled={pending} className={`${primaryBtn} sm:w-auto sm:self-start`}>
        {pending ? "Saving…" : "Save photo"}
      </SubmitButton>
    </form>
  );
}
