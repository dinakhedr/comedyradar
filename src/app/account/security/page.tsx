import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { accountCard, accountH2 } from "@/components/account/ui";
import { outlineBtn } from "@/components/dashboard/ui";
import { SubmitButton } from "@/components/submit-button";
import { requireAccount } from "@/lib/data/dashboard";

export const metadata: Metadata = { title: "Password and security" };

async function DeleteBox() {
  const account = await requireAccount();
  if (account.is_super_admin) return null;
  return (
    <section aria-labelledby="delete" className={`${accountCard} max-w-3xl`}>
      <h2 id="delete" className={accountH2}>
        Delete my account
      </h2>
      <p>This deletes your account and your personal data from Comedy Radar for good. You can&apos;t undo it.</p>
      <Link
        href="/account/delete"
        className="inline-flex min-h-11 items-center justify-center self-start rounded-button border-2 border-[#d12a1f] px-4 text-[15px] font-extrabold text-[#d12a1f] hover:bg-[#d12a1f] hover:text-white"
      >
        Delete my account
      </Link>
    </section>
  );
}

/** My account > Password and security: change password, sign out, delete account. */
export default function SecurityPage() {
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <section aria-labelledby="password" className={`${accountCard} max-w-3xl`}>
        <h2 id="password" className={accountH2}>
          Password
        </h2>
        <p>We email you a link to choose a new password.</p>
        <Link href="/forgot-password" className={`${outlineBtn} self-start`}>
          Change my password
        </Link>
        <div className="flex flex-col gap-3 border-t border-radar-purple/10 pt-4 md:hidden">
          <form action={signOut}>
            <SubmitButton className={outlineBtn}>Sign out</SubmitButton>
          </form>
        </div>
      </section>
      <Suspense fallback={null}>
        <DeleteBox />
      </Suspense>
    </div>
  );
}
