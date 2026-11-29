import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { card } from "@/components/dashboard/ui";
import { SocialImages } from "@/components/admin/social-images";
import { SocialSolo } from "@/components/admin/social-solo";
import { getSocialComedians, getSocialSoloShows } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Social images" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

type Tab = "feature" | "solo";
const TABS: { value: Tab; label: string; href: string; intro: string }[] = [
  { value: "feature", label: "Comedian feature", href: "/admin/social", intro: "Pick a comedian to make the Comedian Feature post for Instagram (1080 × 1350)." },
  { value: "solo", label: "Solo show", href: "/admin/social?tab=solo", intro: "Pick a show with one comedian or club to make the Solo show post for Instagram (1080 × 1350)." },
];

async function Content({ searchParams }: { searchParams: PageProps<"/admin/social">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  if (one(sp.tab) === "solo") {
    const shows = await getSocialSoloShows();
    const id = one(sp.show);
    return <SocialSolo shows={shows} initialId={shows.some((s) => s.id === id) ? id : ""} />;
  }
  const comedians = await getSocialComedians();
  const slug = one(sp.slug);
  const initial = comedians.some((c) => c.slug === slug) ? slug : "";
  return <SocialImages comedians={comedians} initialSlug={initial} />;
}

async function Tabs({ searchParams }: { searchParams: PageProps<"/admin/social">["searchParams"] }) {
  const tab: Tab = one((await searchParams).tab) === "solo" ? "solo" : "feature";
  const current = TABS.find((t) => t.value === tab)!;
  return (
    <>
      <p className="text-radar-purple/80">{current.intro}</p>
      <nav aria-label="Social image templates" className="-mx-1 flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.href}
            aria-current={t.value === tab ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-button px-3 text-[15px] font-extrabold ${t.value === tab ? "bg-stage-black text-white" : "bg-white hover:bg-lavender"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Social images (docs/social-templates.md): Instagram images made from the database. */
export default function AdminSocialPage({ searchParams }: PageProps<"/admin/social">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">SOCIAL IMAGES</h1>
        <Suspense fallback={<div className="h-[76px]" aria-hidden="true" />}>
          <Tabs searchParams={searchParams} />
        </Suspense>
      </div>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} aria-busy="true" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
