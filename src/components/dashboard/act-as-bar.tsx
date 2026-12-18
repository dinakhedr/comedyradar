import { stopActingAs } from "@/app/actions/act-as";
import { readActAs } from "@/lib/act-as";
import { SignInIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";

/**
 * Shown across the dashboard while the super admin acts as this account (Dina, 18 Dec 2026),
 * so it is always clear whose dashboard this is. Back to admin puts the super admin's own session back.
 */
export async function ActAsBar() {
  const act = await readActAs();
  if (!act) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub !== act.id) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 bg-laugh-pink px-[18px] py-2.5 text-[15px] font-extrabold text-stage-black md:px-8">
      <SignInIcon size={20} />
      <span className="min-w-0 flex-1">
        You&apos;re acting as {act.name}. Changes you make here are saved as theirs.
      </span>
      <form action={stopActingAs}>
        <SubmitButton className="inline-flex min-h-11 items-center justify-center rounded-button border-2 border-stage-black bg-white px-4 text-[15px] font-extrabold text-stage-black hover:bg-white/80">
          Back to admin
        </SubmitButton>
      </form>
    </div>
  );
}
