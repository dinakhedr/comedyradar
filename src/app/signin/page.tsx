import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { SignInForm } from "@/components/auth/sign-in-form";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth-forms";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Comedy Radar account.",
  robots: { index: false },
};

const NOTICES: Record<string, string> = {
  link: "That link has expired or was already used. Please sign in, or ask for a new link.",
  signin: "Please sign in to continue.",
  google: "Signing in with Google didn't work. Please try again, or use your email.",
  deleted: "Your account and your personal data are deleted. Thank you for being part of Comedy Radar.",
};

async function SignInContent({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const sp = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const next = safeNext(first(sp.next));
  const notice = NOTICES[first(sp.error) ?? ""];
  // Already signed in: the header's "Sign in" button leads straight to the dashboard.
  // Not when a page just sent them here because their account couldn't be read
  // (?error=signin): going straight back would loop between the two pages.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && first(sp.error) !== "signin") {
    const { data } = await (await createClient()).auth.getClaims();
    if (data?.claims) redirect(next);
  }
  return (
    <AuthShell tab="signin" next={next}>
      <h2 className="font-display text-[28px] leading-none md:text-[32px]">WELCOME BACK</h2>
      <GoogleButton next={next} mode="signin" />
      <SignInForm next={next} notice={notice} noticeOk={first(sp.error) === "deleted"} />
    </AuthShell>
  );
}

/** Sign in (spec 11.4 item 1). */
export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  return (
    <Suspense fallback={<AuthShell tab="signin"><div className="h-72" /></AuthShell>}>
      <SignInContent searchParams={searchParams} />
    </Suspense>
  );
}
