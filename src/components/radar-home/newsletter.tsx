"use client";

import { useActionState, useEffect, useRef } from "react";
import { subscribeToNewsletter } from "@/app/actions/newsletter";
import { SubmitButton } from "@/components/submit-button";
import { trackNewsletterSignup } from "@/lib/analytics";
import { NEWSLETTER_IDLE } from "@/lib/newsletter";

/**
 * Newsletter, "Signal band" (Dina, 2026-12-12): the yellow band with rings
 * going out from an envelope. Saves the email in newsletter_subscribers,
 * with the same bot checks as before.
 */
export function RadarNewsletter() {
  const [state, action, pending] = useActionState(subscribeToNewsletter, NEWSLETTER_IDLE);
  // When the form appeared; forms sent within a second or two are treated as bots.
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
    <section className="rh-nl" aria-labelledby="rh-nl-title" style={{ background: "#ffd60a" }}>
      <span className="rh-nlscan" aria-hidden="true" />
      <div className="rh-wrap rh-nl-grid">
        <div className="rh-nldish" aria-hidden="true">
          <b />
          <b />
          <b />
          <i>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FFD60A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </i>
        </div>
        <div>
          <h2 id="rh-nl-title" className="rh-disp">
            Get every new signal
          </h2>
          <p>New shows and tours in your inbox, every Thursday.</p>
        </div>
        <form action={send}>
          {!done && (
            <div className="rh-nlform">
              <label htmlFor="rh-nl-email" className="rh-sr">
                Email address
              </label>
              <input
                id="rh-nl-email"
                className="rh-nlin"
                name="email"
                type="email"
                required
                maxLength={254}
                placeholder="name@email.com"
                autoComplete="email"
                aria-invalid={state.status === "invalid" || undefined}
                aria-describedby="rh-nl-note"
              />
              {/* Bot trap: people never see or fill this field. */}
              <div aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}>
                <label htmlFor="rh-nl-website">Website</label>
                <input id="rh-nl-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
              </div>
              <SubmitButton type="submit" disabled={pending} className="rh-nlbtn">
                {pending ? "Subscribing…" : "Subscribe"}
              </SubmitButton>
            </div>
          )}
          <p id="rh-nl-note" role="status" className="rh-nlnote">
            {state.message}
          </p>
        </form>
      </div>
    </section>
  );
}
