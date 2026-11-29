import type { Metadata } from "next";
import SignUpPage from "../signup/page";
import { pageOpenGraph } from "@/lib/seo";

const title = "For comedians: list your shows free";
const description =
  "Comedians, groups and managers: get your own page and list your shows and tours on Comedy Radar for free.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/for-comedians" },
  openGraph: pageOpenGraph("for-comedians", title, description, "/for-comedians"),
};

/** For comedians (spec 11.4 item 1): the same split screen as Sign up. */
export default SignUpPage;
