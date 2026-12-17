import Link from "next/link";
import { AssignPanel } from "@/components/AssignPanel";
import { Back } from "@/components/Back";
import { GapMessage } from "@/components/GapMessage";
import { Flash, Submit } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { LOW_CREDIT, loadBalances } from "@/lib/credits";
import {
  MAX_ABSENCES, MAX_MAKEUPS, addDays, dayRange, fmtDayLong, fmtTime, istanbulDate, monthRange,
} from "@/lib/utils";
import { markAllPresent, markCannotCome, setAttendance, toggleSlot } from "../actions";

export const dynamic = "force-dynamic";

const ATT_BTNS = [
  { v: "present", t: "Geldi", on: "bg-sage text-white" },
  { v: "absent", t: "Gelmedi", on: "bg-red-600 text-white" },
  { v: "excused", t: "Mazeretli", on: "bg-black/60 text-white" },
];
const ATT_CHIP: Record<string, [string, string]> = {
  pending: ["Bekliyor", "bg-black/5 text-black/60"],
  present: ["Geldi", "bg-sage/15 text-sage"],
  absent: ["Gelmedi", "bg-red-100 text-red-700"],
  excused: ["Mazeretli", "bg-black/10 text-black/60"],
};

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ gun?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const today = istanbulDate();
  const day = sp.gun && /^\d{4}-\d{2}-\d{2}$/.test(sp.gun) ? sp.gun : today;
  const here = `/admin/seanslar?gun=${day}`;
  const { start, end } = dayRange(day);
  const mr = monthRange(day.slice(0, 7));

  const [slotsRes, membersRes, monthRes] = await Promise.all([
    supabase
      .from("class_slots")
      .select("id, starts_at, duration_min, capacity, is_open, title, bookings(id, status, attendance, is_makeup, member_id, profiles(full_name))")
      .gte("starts_at", start)
      .lt("starts_at", end)
      .order("starts_at"),
    supabase.from("profiles").select("id, full_name").eq("role", "member").eq("active", true).order("full_name"),
    supabase
      .from("bookings")
      .select("member_id, attendance, is_makeup, status, class_slots!inner(starts_at)")
      .gte("class_slots.starts_at", mr.start)
      .lt("class_slots.starts_at", mr.end),
  ]);

  const slots = (slotsRes.data ?? []) as any[];
  const abs = new Map<string, number>(), mk = new Map<string, number>();
  for (const b of (monthRes.data ?? []) as any[]) {
    if (b.attendance === "absent") abs.set(b.member_id, (abs.get(b.member_id) ?? 0) + 1);
    if (b.is_makeup && b.status === "booked") mk.set(b.member_id, (mk.get(b.member_id) ?? 0) + 1);
  }
  const bals = await loadBalances(supabase);
  const members = (membersRes.data ?? []).map((m) => ({ ...m, makeups: mk.get(m.id) ?? 0, credit: bals.get(m.id)?.remaining ?? null }));
  const endTime = (iso: string, min: number) => fmtTime(new Date(new Date(iso).getTime() + min * 60000).toISOString());
  const assignSlots = slots.map((s) => ({
    id: s.id,
    label: `${fmtTime(s.starts_at)} - ${endTime(s.starts_at, s.duration_min)}`,
    booked: (s.bookings ?? []).filter((b: any) => b.status === "booked").length,
    capacity: s.capacity,
    is_open: s.is_open,
  }));

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} err={sp.err} />

      <section className="flex items-center justify-between gap-2">
        <Link href={`/admin/seanslar?gun=${addDays(day, -1)}`} className="btn-ghost btn-sm press">←</Link>
        <div className="text-center">
          <h1 className="h1 capitalize">{fmtDayLong(`${day}T12:00:00+03:00`)}</h1>
          {day !== today && <Link href="/admin/seanslar" className="text-xs font-semibold text-clay">Bugüne dön</Link>}
        </div>
        <Link href={`/admin/seanslar?gun=${addDays(day, 1)}`} className="btn-ghost btn-sm press">→</Link>
      </section>

      <AssignPanel day={day} slots={assignSlots} members={members} back={here} maxMakeups={MAX_MAKEUPS} />

      {slots.length === 0 && (
        <div className="card3d reveal text-center">
          <p className="muted">Bu gün için seans yok.</p>
          <Link href="/admin/dersler" className="btn-primary press mt-3">Ders saati ekle</Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {slots.map((s, i) => {
          const booked = (s.bookings ?? []).filter((b: any) => b.status === "booked");
          const cancelledAbsent = (s.bookings ?? []).filter((b: any) => b.status === "cancelled" && b.attendance === "absent");
          const free = s.capacity - booked.length;
          const isFuture = new Date(s.starts_at) > new Date();
          const badge =
            free <= 0 ? ["Dolu", "bg-red-100 text-red-700 ring-red-200"]
            : booked.length === 0 ? ["Müsait", "bg-sage/10 text-sage ring-sage/30"]
            : ["Az Yer Kaldı", "bg-amber-100 text-amber-800 ring-amber-300"];
          return (
            <div key={s.id} className={`card3d reveal flex flex-col ${s.is_open ? "" : "opacity-70"}`} style={{ ["--i" as any]: i }}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-2xl font-black tracking-tight">{fmtTime(s.starts_at)} - {endTime(s.starts_at, s.duration_min)}</div>
                  <div className="text-xs text-black/45">{s.title}{s.is_open ? "" : " · kapalı"}</div>
                </div>
                <span className={`badge px-3 py-1 ring-1 ${badge[1]}`}>{booked.length}/{s.capacity} {badge[0]}</span>
              </div>

              {/* doluluk çubukları */}
              <div className="my-3 flex gap-1.5">
                {Array.from({ length: s.capacity }).map((_, k) => (
                  <span key={k} className={`h-2 flex-1 rounded-full transition-all ${k < booked.length ? "bg-clay shadow-[0_2px_0_#E5484D]" : "bg-black/10"}`} />
                ))}
              </div>

              <ul className="flex-1 space-y-2">
                {booked.length === 0 && cancelledAbsent.length === 0 && <li className="text-sm text-black/45">Kayıt yok</li>}
                {booked.map((b: any) => {
                  const [ct, cc] = ATT_CHIP[b.attendance] ?? ATT_CHIP.pending;
                  return (
                    <li key={b.id}>
                      <details className="group rounded-2xl bg-sand/70 px-3 py-2">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                          <span className="font-semibold">
                            {b.profiles?.full_name}
                            {b.is_makeup && <span className="badge ml-1.5 bg-clay/15 text-clay">telafi</span>}
                            {(abs.get(b.member_id) ?? 0) >= MAX_ABSENCES && <span className="badge ml-1 bg-red-100 text-red-700">{abs.get(b.member_id)} devamsız</span>}
                          </span>
                          <span className="flex items-center gap-1.5">
                            {bals.get(b.member_id) && (
                              <span title="Kalan ders" className={`badge px-2 py-1 ${bals.get(b.member_id)!.remaining <= 0 ? "bg-red-100 text-red-700" : bals.get(b.member_id)!.remaining <= LOW_CREDIT ? "bg-amber-100 text-amber-800" : "bg-white text-black/60 ring-1 ring-black/10"}`}>🎟 {bals.get(b.member_id)!.remaining}</span>
                            )}
                            <span className={`badge px-3 py-1 ${cc}`}>{ct}</span>
                          </span>
                        </summary>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ATT_BTNS.map((x) => (
                            <form key={x.v} action={setAttendance}>
                              <Back to={here} />
                              <input type="hidden" name="id" value={b.id} />
                              <input type="hidden" name="value" value={x.v} />
                              <Submit className={`btn btn-sm press ${b.attendance === x.v ? x.on : "bg-white ring-1 ring-black/10"}`}>{x.t}</Submit>
                            </form>
                          ))}
                          <Link href={`/admin/uyeler?olcum=${b.member_id}`} className="btn btn-sm bg-white ring-1 ring-black/10">📏 Ölçüm</Link>
                        </div>
                        {isFuture && (
                          <form action={markCannotCome} className="mt-2 space-y-2 rounded-xl bg-white p-2">
                            <Back to={here} />
                            <input type="hidden" name="id" value={b.id} />
                            <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="count" /> Devamsızlık say (geç haber verdi)</label>
                            <Submit className="btn-primary btn-sm press w-full">Gelemeyecek → yeri boşalt ve bildir</Submit>
                          </form>
                        )}
                      </details>
                    </li>
                  );
                })}
                {cancelledAbsent.map((b: any) => (
                  <li key={b.id} className="rounded-2xl border border-dashed border-red-300 px-3 py-2 text-sm text-red-700">
                    {b.profiles?.full_name} — gelemedi (devamsızlık)
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-2">
                {isFuture && free > 0 && (
                  <GapMessage dayLabel={fmtDayLong(s.starts_at)} time={fmtTime(s.starts_at)} free={free} title={s.title} back={here} />
                )}
                <div className="flex gap-2">
                  {booked.some((b: any) => b.attendance === "pending") && !isFuture && (
                    <form action={markAllPresent} className="flex-1">
                      <Back to={here} />
                      <input type="hidden" name="slot_id" value={s.id} />
                      <Submit className="btn-dark btn-sm press w-full">Hepsi geldi ✓</Submit>
                    </form>
                  )}
                  <form action={toggleSlot} className="flex-1">
                    <Back to={here} />
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="open" value={s.is_open ? "0" : "1"} />
                    <Submit className={`btn btn-sm press w-full ${s.is_open ? "bg-sage/15 text-sage" : "bg-red-100 text-red-700"}`}>
                      {s.is_open ? "● Rezervasyona açık" : "● Kapalı — aç"}
                    </Submit>
                  </form>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
