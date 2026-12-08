import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Dina (8 Dec 2026): when the super admin approves a claim or gives someone access to a page,
 * a Member account becomes a Manager, so Dashboard shows in their menu. Comedian and Manager
 * accounts keep their type. Runs as the super admin (the database checks it again).
 */
export async function promoteMember(accountId: string): Promise<void> {
  const supabase = await createClient();
  const { data } = await supabase.from("accounts").select("account_type").eq("id", accountId).maybeSingle();
  if ((data as { account_type?: string } | null)?.account_type !== "member") return;
  const { error } = await supabase.rpc("admin_set_account_type", { p_id: accountId, p_type: "manager" });
  if (error) console.error("promoteMember", error.message);
}
