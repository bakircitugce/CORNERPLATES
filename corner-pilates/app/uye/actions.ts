"use server";

import { revalidatePath } from "next/cache";
import { back, requireMember } from "@/lib/auth";

export async function bookSlot(fd: FormData) {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("book_slot", { p_slot: String(fd.get("slot_id")) });
  revalidatePath("/uye");
  if (error) back("/uye", "err", error.message);
  back("/uye", "ok", "Rezervasyonun alındı, görüşmek üzere!");
}

export async function cancelMyBooking(fd: FormData) {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("cancel_booking", { p_booking: String(fd.get("booking_id")) });
  revalidatePath("/uye");
  if (error) back("/uye", "err", error.message);
  back("/uye", "ok", "Rezervasyonun iptal edildi.");
}

export async function changePassword(fd: FormData) {
  const { supabase } = await requireMember();
  const pw = String(fd.get("password") ?? "");
  if (pw.length < 6) back("/uye", "err", "Şifre en az 6 karakter olmalı");
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) back("/uye", "err", "Şifre değiştirilemedi: " + error.message);
  back("/uye", "ok", "Şifren güncellendi");
}
