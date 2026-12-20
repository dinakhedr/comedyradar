import { redirect } from "next/navigation";

/** The old "Following (soon)" tab is now Favourites (Dina, 2026-12-20). */
export default function FollowingPage() {
  redirect("/account/favourites");
}
