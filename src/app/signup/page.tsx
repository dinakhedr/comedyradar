import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { Suspense } from "react";
import { GoogleButton } from "@/components/auth/google-button";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = {
  title: "Create a free account",
  description: "Create a free Comedy Radar account and follow the comedians, groups and venues you love.",
  alternates: { canonical: "/signup" },
};

/** Sign up (spec 11.4 item 1). */
export default function SignUpPage() {
  return (
    <AuthShell tab="signup">
      <h2 className="font-display text-[28px] leading-none md:text-[32px]">CREATE YOUR FREE ACCOUNT</h2>
      <Suspense fallback={null}>
        <GoogleButton mode="signup" />
      </Suspense>
      <SignUpForm />
    </AuthShell>
  );
}
