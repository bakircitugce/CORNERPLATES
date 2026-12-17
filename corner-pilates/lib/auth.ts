import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  role: "admin" | "member";
  active: boolean;
  monthly_fee: number | null;
  notes: string | null;
  start_date?: string | null;
  height_cm?: number | null;
  created_at: string;
};

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return { supabase, user, profile: profile as Profile | null };
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s.user) redirect("/giris");
  if (s.profile?.role !== "admin") redirect("/uye");
  return { supabase: s.supabase, user: s.user, profile: s.profile! };
}

export async function requireMember() {
  const s = await getSession();
  if (!s.user || !s.profile) redirect("/giris");
  return { supabase: s.supabase, user: s.user, profile: s.profile };
}

/** Form aksiyonlarından sonra mesajla aynı sayfaya dön */
export function back(target: FormDataEntryValue | string | null, kind: "ok" | "err", msg: string): never {
  const u = new URL(String(target || "/"), "http://x");
  u.searchParams.delete("ok");
  u.searchParams.delete("err");
  u.searchParams.set(kind, msg);
  redirect(u.pathname + u.search);
}
