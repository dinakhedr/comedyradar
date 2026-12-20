"use client";

import { useActionState, useEffect, useRef } from "react";
import { subscribeToNewsletter } from "@/app/actions/newsletter";
import { trackNewsletterSignup } from "@/lib/analytics";
import { NEWSLETTER_IDLE } from "@/lib/newsletter";
import { SubmitButton } from "@/components/submit-button";
import { MailIcon } from "../icons";

/** The weekly lineup sign-up as a small card; it saves the email the same way as the site's yellow band. */
export function WhatsOnNewsletter() {
  const [state, action, pending] = useActionState(subscribeToNewsletter, NEWSLETTER_IDLE);
  const started = useRef(0);
  useEffect(() => {
    started.current = Date.now();
  }, []);
  const send = (form: FormData) => {
    form.set("started", String(started.current || ""));
    return action(form);
  };
  const done = state.status === "ok";
  useEffect(() => {
    if (done) trackNewsletterSignup();
  }, [done]);

  return (
    <section aria-labelledby="whats-on-newsletter" className="rounded-[20px] border border-plum-line bg-radar-plum p-4">
      <h2 id="whats-on-newsletter" className="mb-2.5 flex items-center gap-2 text-[15px] font-extrabold">
        <MailIcon size={20} className="text-spotlight-yellow" />
        The weekly lineup in your inbox
      </h2>
      <form action={send} className="relative flex flex-col gap-2">
        {!done && (
          <div className="flex gap-2">
            <label htmlFor="whats-on-email" className="sr-only">
              Email address
            </label>
            <input
              id="whats-on-email"
              name="email"
              type="email"
              required
              maxLength={254}
              placeholder="Your email"
              autoComplete="email"
              aria-invalid={state.status === "invalid" || undefined}
              aria-describedby="whats-on-newsletter-note"
              className="min-h-11 min-w-0 flex-1 rounded-button bg-white px-4 text-small text-radar-purple placeholder:text-radar-purple/60"
            />
            {/* Bot trap: people never see or fill this field. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="whats-on-website">Website</label>
              <input id="whats-on-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
            </div>
            <SubmitButton
              type="submit"
              disabled={pending}
              className="min-h-11 rounded-button bg-spotlight-yellow px-4 text-small font-extrabold text-radar-purple hover:bg-white disabled:opacity-70"
            >
              {pending ? "Joining…" : "Join"}
            </SubmitButton>
          </div>
        )}
        <p id="whats-on-newsletter-note" role="status" className="min-h-5 text-xs font-bold text-lavender">
          {state.message}
        </p>
      </form>
    </section>
  );
}
