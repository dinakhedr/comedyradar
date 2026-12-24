import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { Suspense } from "react";
import { GoogleButton } from "@/components/auth/google-button";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { pageOpenGraph } from "@/lib/seo";

const title = "For comedians: list your shows free";
const description =
  "Comedians, groups and managers: get your own page and list your shows and tours on Comedy Radar for free, so fans can find your next show.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/for-comedians" },
  openGraph: pageOpenGraph("for-comedians", title, description, "/for-comedians"),
};

/** For comedians (spec 11.4 item 1): the same sign-up form, with the creator pitch on the left. */
export default function ForComediansPage() {
  return (
    <AuthShell tab="signup" audience="creator">
      <h2 className="font-display text-[28px] leading-none md:text-[32px]">CREATE YOUR FREE ACCOUNT</h2>
      <Suspense fallback={null}>
        <GoogleButton mode="signup" />
      </Suspense>
      <SignUpForm />
    </AuthShell>
  );
}
