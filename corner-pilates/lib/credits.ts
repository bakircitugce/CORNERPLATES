// Ders paketi hesabı: alınan toplam ders − gelinen ders = kalan
// (Gelmedi / devamsızlık dersten düşmez, ayrı takip edilir.)
import type { SupabaseClient } from "@supabase/supabase-js";

export type Balance = { total: number; used: number; booked: number; remaining: number; hasPackage: boolean };
export const LOW_CREDIT = 2; // bu kadar veya daha az kalınca uyar

export async function loadBalances(supabase: SupabaseClient, memberIds?: string[]) {
  let pq = supabase.from("lesson_packages").select("member_id, lessons, starts_on");
  if (memberIds) pq = pq.in("member_id", memberIds);
  const { data: pk } = await pq;
  const since = new Map<string, string>();
  const total = new Map<string, number>();
  for (const p of pk ?? []) {
    total.set(p.member_id, (total.get(p.member_id) ?? 0) + Number(p.lessons));
    const s = since.get(p.member_id);
    if (!s || p.starts_on < s) since.set(p.member_id, p.starts_on);
  }
  const ids = [...total.keys()];
  const map = new Map<string, Balance>();
  if (!ids.length) return map;
  const { data: bk } = await supabase
    .from("bookings")
    .select("member_id, status, attendance, class_slots!inner(starts_at)")
    .in("member_id", ids)
    .or("attendance.eq.present,and(status.eq.booked,attendance.eq.pending)");
  const now = Date.now();
  for (const id of ids) map.set(id, { total: total.get(id)!, used: 0, booked: 0, remaining: total.get(id)!, hasPackage: true });
  for (const b of (bk ?? []) as any[]) {
    const m = map.get(b.member_id)!;
    const at = new Date(b.class_slots.starts_at).getTime();
    if (b.attendance === "present" && at >= new Date(since.get(b.member_id) + "T00:00:00+03:00").getTime()) m.used++;
    else if (b.status === "booked" && b.attendance === "pending" && at >= now) m.booked++;
  }
  for (const m of map.values()) m.remaining = m.total - m.used;
  return map;
}

export const creditTone = (b?: Balance) =>
  !b ? "bg-black/5 text-black/45" : b.remaining <= 0 ? "bg-red-100 text-red-700" : b.remaining <= LOW_CREDIT ? "bg-amber-100 text-amber-800" : "bg-sage/15 text-sage";
export const creditText = (b?: Balance) => (!b ? "Paket yok" : b.remaining <= 0 ? `Paket bitti (${b.total})` : `${b.remaining}/${b.total} ders kaldı`);
