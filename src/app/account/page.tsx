import type { Metadata } from "next";
import { Suspense } from "react";
import { NameForm } from "@/components/account/name-form";
import { PhotoForm } from "@/components/account/photo-form";
import { accountCard, accountH2 } from "@/components/account/ui";
import { SuccessNote } from "@/components/status-note";
import { requireAccount } from "@/lib/data/dashboard";

export const metadata: Metadata = { title: { absolute: "My account | Comedy Radar" } };

async function Profile({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const [sp, account] = await Promise.all([searchParams, requireAccount()]);
  return (
    <div className="flex flex-col gap-4">
      {sp.welcome === "1" && <SuccessNote>Your email is confirmed. Welcome to Comedy Radar!</SuccessNote>}
      {sp.password === "updated" && <SuccessNote>Your new password is saved.</SuccessNote>}
      <section aria-labelledby="details" className={`${accountCard} max-w-3xl`}>
        <h2 id="details" className={accountH2}>
          My profile
        </h2>
        <PhotoForm photo={account.avatar_url} />
        <div className="border-t border-radar-purple/10 pt-4">
          <NameForm name={account.display_name ?? ""} />
        </div>
        <div className="flex flex-col gap-1 border-t border-radar-purple/10 pt-4">
          <span className="text-[15px] font-extrabold">Email</span>
          <span className="break-all">{account.email}</span>
        </div>
      </section>
    </div>
  );
}

/** My account > My profile: photo, name and email. */
export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <Suspense fallback={<div className="h-96 max-w-3xl rounded-[28px] bg-white/10" />}>
      <Profile searchParams={searchParams} />
    </Suspense>
  );
}
