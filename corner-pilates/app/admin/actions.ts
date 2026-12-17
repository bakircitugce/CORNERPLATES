"use server";

import { randomInt } from "crypto";
import { revalidatePath } from "next/cache";
import { back, requireAdmin } from "@/lib/auth";
import { clearFinanceCookie, financePin, isFinanceUnlocked, setFinanceCookie } from "@/lib/finance";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  MAX_CAPACITY, MAX_MAKEUPS, monthRange, addDays, istanbulDate, normKey, normalizePhone, parseDate, parseNum, phoneToEmail, toIso, weekday,
} from "@/lib/utils";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const done = () => revalidatePath("/", "layout");

/** Üyeler için 6 haneli rastgele şifre (telefonda kolay yazılır) */
const genPassword = () => String(randomInt(100000, 1000000));

export type Cred = { ok: true; id: string; name: string; phone: string; password: string } | { ok: false; error: string };

// ======================= DERS SAATLERİ =======================

export async function createSlot(fd: FormData) {
  const { supabase } = await requireAdmin();
  const date = s(fd, "date"), time = s(fd, "time");
  if (!date || !time) back(fd.get("_back"), "err", "Tarih ve saat gerekli");
  const { error } = await supabase.from("class_slots").insert({
    starts_at: toIso(date, time),
    duration_min: Number(s(fd, "duration") || 50),
    capacity: Math.min(MAX_CAPACITY, Number(s(fd, "capacity") || MAX_CAPACITY)),
    title: s(fd, "title") || "Reformer",
  });
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Ders eklendi");
}

/** Haftalık program: seçilen günler × saatler, tarih aralığı boyunca */
export async function createRecurring(fd: FormData) {
  const { supabase } = await requireAdmin();
  const from = s(fd, "from"), to = s(fd, "to");
  const days = fd.getAll("days").map(Number);
  const times = s(fd, "times").split(/[\s,;]+/).filter((t) => /^\d{1,2}[:.]\d{2}$/.test(t)).map((t) => t.replace(".", ":").padStart(5, "0"));
  if (!from || !to || !days.length || !times.length) back(fd.get("_back"), "err", "Tarih aralığı, gün ve saat seçin");
  if (to < from) back(fd.get("_back"), "err", "Bitiş tarihi başlangıçtan önce olamaz");

  const rows: any[] = [];
  for (let d = from; d <= to && rows.length < 1000; d = addDays(d, 1)) {
    if (!days.includes(weekday(d))) continue;
    for (const t of times)
      rows.push({
        starts_at: toIso(d, t),
        duration_min: Number(s(fd, "duration") || 50),
        capacity: Math.min(MAX_CAPACITY, Number(s(fd, "capacity") || MAX_CAPACITY)),
        title: s(fd, "title") || "Reformer",
      });
  }
  // Aynı saatte zaten ders varsa tekrar ekleme
  const { data: existing } = await supabase
    .from("class_slots")
    .select("starts_at")
    .gte("starts_at", `${from}T00:00:00+03:00`)
    .lt("starts_at", `${addDays(to, 1)}T00:00:00+03:00`);
  const have = new Set((existing ?? []).map((e) => new Date(e.starts_at).getTime()));
  const fresh = rows.filter((r) => !have.has(new Date(r.starts_at).getTime()));
  if (fresh.length) {
    const { error } = await supabase.from("class_slots").insert(fresh);
    if (error) back(fd.get("_back"), "err", error.message);
  }
  done();
  back(fd.get("_back"), "ok", `${fresh.length} ders oluşturuldu${rows.length - fresh.length ? `, ${rows.length - fresh.length} tanesi zaten vardı` : ""}`);
}

export async function toggleSlot(fd: FormData) {
  const { supabase } = await requireAdmin();
  const open = s(fd, "open") === "1";
  const { error } = await supabase.from("class_slots").update({ is_open: open }).eq("id", s(fd, "id"));
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", open ? "Ders rezervasyona açıldı" : "Ders kapatıldı");
}

export async function updateSlot(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("class_slots")
    .update({
      starts_at: toIso(s(fd, "date"), s(fd, "time")),
      duration_min: Number(s(fd, "duration") || 50),
      capacity: Math.min(MAX_CAPACITY, Number(s(fd, "capacity") || MAX_CAPACITY)),
      title: s(fd, "title") || "Reformer",
    })
    .eq("id", s(fd, "id"));
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Ders güncellendi");
}

export async function deleteSlot(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("class_slots").delete().eq("id", s(fd, "id"));
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Ders silindi");
}

/** Tek tuşla bir günün tüm derslerini aç/kapat (tatil vb.) */
export async function toggleDay(fd: FormData) {
  const { supabase } = await requireAdmin();
  const day = s(fd, "day");
  const open = s(fd, "open") === "1";
  const { error } = await supabase
    .from("class_slots")
    .update({ is_open: open })
    .gte("starts_at", `${day}T00:00:00+03:00`)
    .lt("starts_at", `${addDays(day, 1)}T00:00:00+03:00`);
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", open ? "Günün tüm dersleri açıldı" : "Günün tüm dersleri kapatıldı");
}

// ======================= YOKLAMA / REZERVASYON =======================

export async function setAttendance(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("bookings").update({ attendance: s(fd, "value") }).eq("id", s(fd, "id"));
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Yoklama kaydedildi");
}

/** Herkesi tek tuşla "geldi" işaretle */
export async function markAllPresent(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("bookings")
    .update({ attendance: "present" })
    .eq("slot_id", s(fd, "slot_id"))
    .eq("status", "booked")
    .eq("attendance", "pending");
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Bekleyenlerin hepsi 'geldi' işaretlendi");
}

/** Üye gelemeyecek → yer boşalır, tüm üyelere "boş yer" bildirimi gider */
export async function markCannotCome(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("cancel_booking", {
    p_booking: s(fd, "id"),
    p_count_absence: fd.get("count") === "on",
    p_notify: fd.get("notify") !== "off",
  });
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Yer boşaltıldı, üyelere bildirim gönderildi");
}

export async function adminAddBooking(fd: FormData) {
  const { supabase } = await requireAdmin();
  const member = s(fd, "member_id");
  const slot = s(fd, "slot_id");
  const makeup = fd.get("makeup") === "on";
  if (!member || !slot) back(fd.get("_back"), "err", "Üye ve seans seçin");
  const { error } = await supabase.rpc("book_slot", { p_slot: slot, p_member: member, p_makeup: makeup });
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  if (makeup) {
    // Bu ay kaç telafi kullandı? 2'ye ulaştıysa uyar
    const { data: sl } = await supabase.from("class_slots").select("starts_at").eq("id", slot).single();
    const mr = monthRange(istanbulDate(new Date(sl!.starts_at)).slice(0, 7));
    const { data: mk } = await supabase
      .from("bookings")
      .select("id, class_slots!inner(starts_at)")
      .eq("member_id", member)
      .eq("is_makeup", true)
      .eq("status", "booked")
      .gte("class_slots.starts_at", mr.start)
      .lt("class_slots.starts_at", mr.end);
    const n = mk?.length ?? 0;
    if (n >= MAX_MAKEUPS)
      back(fd.get("_back"), "err", `Telafi atandı ✓ — DİKKAT: bu üye bu ay ${n}/${MAX_MAKEUPS} telafi hakkına ulaştı${n > MAX_MAKEUPS ? " (hak aşıldı)" : ""}`);
    back(fd.get("_back"), "ok", `Telafi dersi atandı (${n}/${MAX_MAKEUPS})`);
  }
  back(fd.get("_back"), "ok", "Üye seansa atandı");
}

export async function sendAnnouncement(fd: FormData) {
  const { supabase } = await requireAdmin();
  const title = s(fd, "title"), body = s(fd, "body");
  if (!title || !body) back(fd.get("_back"), "err", "Başlık ve mesaj gerekli");
  const { error } = await supabase.from("notifications").insert({ title, body, target_member_id: s(fd, "target") || null });
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Bildirim gönderildi");
}

export async function deleteNotification(fd: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("notifications").delete().eq("id", s(fd, "id"));
  done();
  back(fd.get("_back"), "ok", "Bildirim silindi");
}

// ======================= ÜYELER =======================

async function createMemberAccount(full_name: string, phone: string, password: string, monthly_fee: number | null) {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: phoneToEmail(phone),
    password,
    email_confirm: true,
    user_metadata: { full_name, phone, monthly_fee: monthly_fee ?? "" },
  });
  if (error) {
    const msg = /already|registered|exists/i.test(error.message) ? "Bu telefon numarası zaten kayıtlı" : error.message;
    return { id: null as string | null, error: msg };
  }
  return { id: data.user!.id, error: null as string | null };
}

export async function createMember(fd: FormData) {
  await requireAdmin();
  const full_name = s(fd, "full_name");
  const phone = normalizePhone(s(fd, "phone"));
  if (!full_name || phone.length !== 10) back(fd.get("_back"), "err", "Ad soyad ve 10 haneli telefon gerekli (5xx...)");
  const password = s(fd, "password") || genPassword();
  const { id, error } = await createMemberAccount(full_name, phone, password, parseNum(s(fd, "monthly_fee")));
  done();
  if (error) back(fd.get("_back"), "err", error);
  back(`/admin/uyeler/${id}`, "ok", `Üye eklendi. Giriş: telefon + şifre "${password}"`);
}

/** Yeni üye: şifre boşsa otomatik oluşturulur, sonuç ekranda gösterilir */
export async function createMemberAuto(_prev: Cred | null, fd: FormData): Promise<Cred> {
  await requireAdmin();
  const full_name = s(fd, "full_name");
  const phone = normalizePhone(s(fd, "phone"));
  if (!full_name) return { ok: false, error: "Ad soyad girin" };
  if (phone.length !== 10) return { ok: false, error: "Telefon 10 haneli olmalı (5xx xxx xx xx)" };
  const typed = s(fd, "password");
  if (typed && typed.length < 6) return { ok: false, error: "Şifre en az 6 karakter olmalı (boş bırakırsan otomatik oluşur)" };
  const password = typed || genPassword();
  const fee = fd.has("monthly_fee") && (await isFinanceUnlocked()) ? parseNum(s(fd, "monthly_fee")) : null;
  const { id, error } = await createMemberAccount(full_name, phone, password, fee);
  if (error || !id) return { ok: false, error: error ?? "Üye oluşturulamadı" };
  const lessons = Math.round(parseNum(s(fd, "lessons")) ?? 0);
  if (lessons > 0) {
    const { supabase } = await requireAdmin();
    await supabase.from("lesson_packages").insert({ member_id: id, lessons, starts_on: istanbulDate() });
  }
  done();
  return { ok: true, id, name: full_name, phone, password };
}

/** Üyeye yeni rastgele şifre ata */
export async function regeneratePassword(memberId: string): Promise<Cred> {
  const { supabase } = await requireAdmin();
  const { data: p } = await supabase.from("profiles").select("full_name, phone, role").eq("id", memberId).single();
  if (!p || p.role === "admin") return { ok: false, error: "Üye bulunamadı" };
  const password = genPassword();
  const { error } = await createAdminClient().auth.admin.updateUserById(memberId, { password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: memberId, name: p.full_name, phone: p.phone ?? "", password };
}

/** Yöneticinin kendi şifresini değiştirmesi */
export async function changeMyPassword(fd: FormData) {
  const { supabase } = await requireAdmin();
  const pw = s(fd, "password");
  if (pw.length < 6) back(fd.get("_back"), "err", "Şifre en az 6 karakter olmalı");
  if (pw !== s(fd, "password2")) back(fd.get("_back"), "err", "Şifreler aynı değil");
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) back(fd.get("_back"), "err", "Şifre değiştirilemedi: " + error.message);
  back(fd.get("_back"), "ok", "Yönetici şifren değiştirildi");
}

export async function updateMember(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = s(fd, "id");
  const phone = normalizePhone(s(fd, "phone"));
  const { data: before } = await supabase.from("profiles").select("phone, role").eq("id", id).single();
  if (phone && phone !== before?.phone && before?.role !== "admin") {
    if (phone.length !== 10) back(fd.get("_back"), "err", "Telefon 10 haneli olmalı");
    const { error } = await createAdminClient().auth.admin.updateUserById(id, { email: phoneToEmail(phone), email_confirm: true });
    if (error) back(fd.get("_back"), "err", "Telefon güncellenemedi: " + error.message);
  }
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: s(fd, "full_name"),
      phone: phone || null,
      ...(fd.has("monthly_fee") && (await isFinanceUnlocked()) ? { monthly_fee: parseNum(s(fd, "monthly_fee")) } : {}),
      notes: s(fd, "notes") || null,
      active: fd.get("active") === "on",
    })
    .eq("id", id);
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Üye bilgileri kaydedildi");
}

export async function resetPassword(fd: FormData) {
  await requireAdmin();
  const pw = s(fd, "password");
  if (pw.length < 6) back(fd.get("_back"), "err", "Şifre en az 6 karakter");
  const { error } = await createAdminClient().auth.admin.updateUserById(s(fd, "id"), { password: pw });
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", `Yeni şifre: ${pw}`);
}

export async function deleteMember(fd: FormData) {
  await requireAdmin();
  const { error } = await createAdminClient().auth.admin.deleteUser(s(fd, "id"));
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back("/admin/uyeler", "ok", "Üye ve tüm kayıtları silindi");
}

// ======================= ÖLÇÜ & ÖDEME =======================

const MEASURE_KEYS = ["weight_kg", "chest_cm", "waist_cm", "hip_cm", "basen_cm", "thigh_r_cm", "thigh_l_cm", "arm_r_cm", "arm_l_cm"] as const;

export async function addMeasurement(fd: FormData) {
  const { supabase } = await requireAdmin();
  const row: Record<string, any> = { member_id: s(fd, "member_id"), measured_at: s(fd, "measured_at") || istanbulDate(), note: s(fd, "note") || null };
  let any = false;
  for (const k of MEASURE_KEYS) {
    const v = parseNum(s(fd, k));
    row[k] = v && v > 0 ? v : null;
    if (row[k] != null) any = true;
  }
  if (!any) back(fd.get("_back"), "err", "En az bir ölçü girin");
  const { error } = await supabase.from("measurements").insert(row);
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Ölçüm kaydedildi");
}

export async function deleteMeasurement(fd: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("measurements").delete().eq("id", s(fd, "id"));
  done();
  back(fd.get("_back"), "ok", "Ölçüm silindi");
}

export async function addPayment(fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!(await isFinanceUnlocked())) back(fd.get("_back"), "err", "Önce Kazanç şifresini girin");
  const amount = parseNum(s(fd, "amount"));
  if (amount == null) back(fd.get("_back"), "err", "Tutar girin");
  const paid_at = s(fd, "paid_at") || istanbulDate();
  const { error } = await supabase.from("payments").insert({
    member_id: s(fd, "member_id"),
    amount,
    paid_at,
    period: s(fd, "period") || paid_at.slice(0, 7),
    method: s(fd, "method") || null,
    note: s(fd, "note") || null,
  });
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Ödeme kaydedildi");
}

export async function deletePayment(fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!(await isFinanceUnlocked())) back(fd.get("_back"), "err", "Önce Kazanç şifresini girin");
  await supabase.from("payments").delete().eq("id", s(fd, "id"));
  done();
  back(fd.get("_back"), "ok", "Ödeme silindi");
}

export async function saveBodyInfo(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("profiles")
    .update({ start_date: s(fd, "start_date") || null, height_cm: parseNum(s(fd, "height_cm")) })
    .eq("id", s(fd, "id"));
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Bilgiler kaydedildi");
}

/** Üyeye WhatsApp ile gönderilecek 3D gelişim raporu linki */
export async function createShareLink(fd: FormData) {
  const { supabase } = await requireAdmin();
  const token = crypto.randomUUID().replace(/-/g, "") + Math.random().toString(36).slice(2, 8);
  const { error } = await supabase.from("progress_shares").insert({ token, member_id: s(fd, "member_id") });
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Gelişim raporu linki hazır — WhatsApp ile gönderebilirsin");
}

// ======================= DERS PAKETİ =======================

export async function addPackage(fd: FormData) {
  const { supabase } = await requireAdmin();
  const lessons = Math.round(parseNum(s(fd, "lessons")) ?? 0);
  if (lessons < 1) back(fd.get("_back"), "err", "Ders sayısı girin (örn. 8)");
  const { error } = await supabase.from("lesson_packages").insert({
    member_id: s(fd, "member_id"),
    lessons,
    starts_on: s(fd, "starts_on") || istanbulDate(),
    note: s(fd, "note") || null,
  });
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", `${lessons} derslik paket tanımlandı`);
}

export async function deletePackage(fd: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("lesson_packages").delete().eq("id", s(fd, "id"));
  done();
  back(fd.get("_back"), "ok", "Paket silindi");
}

// ======================= KAZANÇ ŞİFRESİ =======================

export async function unlockFinance(fd: FormData) {
  await requireAdmin();
  if (s(fd, "pin") !== financePin()) back(fd.get("_back"), "err", "Şifre yanlış");
  await setFinanceCookie();
  back(fd.get("_back"), "ok", "Kilit açıldı (30 dk)");
}

export async function lockFinance(fd: FormData) {
  await requireAdmin();
  await clearFinanceCookie();
  back(fd.get("_back"), "ok", "Kazanç ekranı kilitlendi");
}

// ======================= İÇE AKTARMA (Excel / CSV) =======================

const ALIASES: Record<string, string[]> = {
  full_name: ["adsoyad", "adisoyadi", "isimsoyisim", "isim", "ad", "uye", "uyeadi", "name", "musteri"],
  phone: ["telefon", "tel", "gsm", "cep", "ceptelefonu", "telefonno", "phone"],
  password: ["sifre", "parola", "password"],
  monthly_fee: ["aylikucret", "ucret", "aidat", "uyelikucreti"],
  lessons: ["derssayisi", "ders", "paket", "dershakki", "kalanders"],
  notes: ["notlar", "aciklama"],
  date: ["tarih", "olcumtarihi", "odemetarihi", "date"],
  weight_kg: ["kilo", "agirlik", "kg", "weight"],
  chest_cm: ["gogus", "gogusolcusu"],
  waist_cm: ["bel", "belolcusu"],
  hip_cm: ["kalca", "kalcaolcusu"],
  basen_cm: ["basen"],
  arm_r_cm: ["sagkol", "kol", "kolcevresi", "pazu"],
  arm_l_cm: ["solkol", "kol", "kolcevresi", "pazu"],
  thigh_r_cm: ["sagbacak", "bacak", "uyluk", "bacakcevresi"],
  thigh_l_cm: ["solbacak", "bacak", "uyluk", "bacakcevresi"],
  note: ["not", "aciklama", "notlar"],
  amount: ["tutar", "odeme", "miktar", "odenen", "ucret"],
  period: ["donem", "ay", "odemedonemi"],
  method: ["yontem", "odemeyontemi", "odemesekli", "tur"],
};

function mapRow(raw: Record<string, unknown>, fields: string[]) {
  const out: Record<string, unknown> = {};
  const keys = Object.keys(raw).map((k) => [normKey(k), k] as const);
  for (const f of fields) {
    let hit: readonly [string, string] | undefined;
    for (const a of ALIASES[f] ?? []) if (!hit) hit = keys.find(([n]) => n === a); // önce en özel başlık
    if (hit) out[f] = raw[hit[1]];
  }
  return out;
}

export type ImportResult = { ok: number; errors: string[]; creds?: { name: string; phone: string; password: string }[] };

export async function importData(kind: "members" | "measurements" | "payments", rows: Record<string, unknown>[]): Promise<ImportResult> {
  const { supabase } = await requireAdmin();
  const errors: string[] = [];
  const creds: { name: string; phone: string; password: string }[] = [];
  let ok = 0;
  if (rows.length > 3000) return { ok: 0, errors: ["Tek seferde en fazla 3000 satır"] };

  const { data: profs } = await supabase.from("profiles").select("id, full_name, phone").eq("role", "member");
  const byPhone = new Map((profs ?? []).filter((p) => p.phone).map((p) => [p.phone!, p.id]));
  const byName = new Map<string, string | null>();
  for (const p of profs ?? []) {
    const k = normKey(p.full_name);
    byName.set(k, byName.has(k) ? null : p.id); // aynı isimden 2 kişi varsa isimle eşleştirme yapma
  }
  const findMember = (r: Record<string, unknown>) => {
    const ph = normalizePhone(String(r.phone ?? ""));
    if (ph && byPhone.has(ph)) return byPhone.get(ph)!;
    const nm = r.full_name ? byName.get(normKey(String(r.full_name))) : null;
    return nm ?? null;
  };

  if (kind === "members") {
    for (const [i, raw] of rows.entries()) {
      const r = mapRow(raw, ["full_name", "phone", "password", "monthly_fee", "notes", "lessons"]);
      const line = `Satır ${i + 2}`;
      const name = String(r.full_name ?? "").trim();
      const phone = normalizePhone(String(r.phone ?? ""));
      if (!name || phone.length !== 10) { errors.push(`${line}: ad soyad veya telefon eksik/hatalı`); continue; }
      if (byPhone.has(phone)) {
        await supabase.from("profiles").update({ full_name: name, monthly_fee: parseNum(r.monthly_fee), notes: (r.notes as string) || null }).eq("id", byPhone.get(phone)!);
        ok++;
        continue;
      }
      const given = String(r.password ?? "").trim();
      const pw = given.length >= 6 ? given : genPassword();
      const res = await createMemberAccount(name, phone, pw, parseNum(r.monthly_fee));
      if (res.error) errors.push(`${line} (${name}): ${res.error}`);
      else {
        ok++;
        creds.push({ name, phone, password: pw });
        const ls = Math.round(parseNum(r.lessons) ?? 0);
        if (ls > 0) await supabase.from("lesson_packages").insert({ member_id: res.id!, lessons: ls, starts_on: istanbulDate() });
        byPhone.set(phone, res.id!);
        if (r.notes) await supabase.from("profiles").update({ notes: String(r.notes) }).eq("id", res.id!);
      }
    }
  }

  if (kind === "measurements") {
    const batch: any[] = [];
    for (const [i, raw] of rows.entries()) {
      const r = mapRow(raw, ["full_name", "phone", "date", "note", ...MEASURE_KEYS]);
      const id = findMember(r);
      if (!id) { errors.push(`Satır ${i + 2}: üye bulunamadı (${r.full_name ?? ""} ${r.phone ?? ""})`); continue; }
      const date = parseDate(r.date);
      if (!date) { errors.push(`Satır ${i + 2}: tarih okunamadı (${r.date ?? "boş"})`); continue; }
      const row: Record<string, unknown> = { member_id: id, measured_at: date, note: r.note ? String(r.note) : null };
      let any = false;
      for (const k of MEASURE_KEYS) { row[k] = parseNum(r[k]); if (row[k] != null) any = true; }
      if (!any) { errors.push(`Satır ${i + 2}: hiç ölçü değeri yok`); continue; }
      batch.push(row);
    }
    if (batch.length) {
      const { error } = await supabase.from("measurements").insert(batch);
      if (error) errors.push(error.message); else ok = batch.length;
    }
  }

  if (kind === "payments") {
    const batch: any[] = [];
    for (const [i, raw] of rows.entries()) {
      const r = mapRow(raw, ["full_name", "phone", "date", "amount", "period", "method", "note"]);
      const id = findMember(r);
      if (!id) { errors.push(`Satır ${i + 2}: üye bulunamadı (${r.full_name ?? ""} ${r.phone ?? ""})`); continue; }
      const amount = parseNum(r.amount);
      const date = parseDate(r.date) ?? istanbulDate();
      if (amount == null) { errors.push(`Satır ${i + 2}: tutar yok`); continue; }
      let period = String(r.period ?? "").trim();
      const pm = period.match(/^(\d{4})[-/.](\d{1,2})$/) ?? period.match(/^(\d{1,2})[-/.](\d{4})$/);
      period = pm ? (pm[1].length === 4 ? `${pm[1]}-${pm[2].padStart(2, "0")}` : `${pm[2]}-${pm[1].padStart(2, "0")}`) : date.slice(0, 7);
      batch.push({ member_id: id, amount, paid_at: date, period, method: r.method ? String(r.method) : null, note: r.note ? String(r.note) : null });
    }
    if (batch.length) {
      const { error } = await supabase.from("payments").insert(batch);
      if (error) errors.push(error.message); else ok = batch.length;
    }
  }

  done();
  return { ok, errors: errors.slice(0, 50), creds };
}

export async function setFee(fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!(await isFinanceUnlocked())) back(fd.get("_back"), "err", "Önce Kazanç şifresini girin");
  const { error } = await supabase.from("profiles").update({ monthly_fee: parseNum(s(fd, "fee")) }).eq("id", s(fd, "id"));
  done();
  if (error) back(fd.get("_back"), "err", error.message);
  back(fd.get("_back"), "ok", "Ücret güncellendi");
}
