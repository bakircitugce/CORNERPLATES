"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginToEmail } from "@/lib/utils";

export async function login(fd: FormData) {
  const id = String(fd.get("id") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!id || !password) redirect("/giris?err=" + encodeURIComponent("Telefon ve şifre gerekli"));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: loginToEmail(id), password });
  if (error) redirect("/giris?err=" + encodeURIComponent("Telefon/e-posta veya şifre hatalı"));
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/giris");
}
