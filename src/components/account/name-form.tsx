"use client";

import { useActionState } from "react";
import { updateMyName, type NameState } from "@/app/actions/account";
import { Field, FormMessage, primaryBtn } from "@/components/auth/fields";
import { SubmitButton } from "@/components/submit-button";

/** Change the name on your account (/account). */
export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<NameState, FormData>(updateMyName, {});
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <Field label="Your name" name="name" autoComplete="name" defaultValue={state.name ?? name} error={state.error} maxLength={80} />
      <FormMessage message={state.message} tone={state.ok ? "ok" : "error"} />
      <SubmitButton type="submit" disabled={pending} className={`${primaryBtn} sm:w-auto sm:self-start`}>
        {pending ? "Saving…" : "Save name"}
      </SubmitButton>
    </form>
  );
}
