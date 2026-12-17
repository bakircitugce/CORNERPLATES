"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loginToEmail } from "@/lib/utils";

/** "admin" kullanıcı adını yönetici hesabının e-postasına çevirir */
async function adminEmail(): Promise<string | null> {
  if (process.env.ADMIN_EMAIL) return process.env.ADMIN_EMAIL.trim().toLowerCase();
  try {
    const db = createAdminClient();
    const { data } = await db.from("profiles").select("id").eq("role", "admin").order("created_at").limit(1);
    const id = data?.[0]?.id;
    if (!id) return null;
    const { data: u } = await db.auth.admin.getUserById(id);
    return u.user?.email ?? null;
  } catch {
    return null;
  }
}

export async function login(fd: FormData) {
  const id = String(fd.get("id") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!id || !password) redirect("/giris?err=" + encodeURIComponent("Kullanıcı adı / telefon ve şifre gerekli"));
  let email = loginToEmail(id);
  if (id.toLowerCase() === "admin") {
    const e = await adminEmail();
    if (!e) redirect("/giris?err=" + encodeURIComponent("Yönetici hesabı bulunamadı"));
    email = e;
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/giris?err=" + encodeURIComponent("Kullanıcı adı / telefon veya şifre hatalı"));
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/giris");
}
