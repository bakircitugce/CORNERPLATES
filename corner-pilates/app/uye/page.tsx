import { logout } from "@/app/giris/actions";
import { LiveNotifications } from "@/components/LiveNotifications";
import { MEASURE_FIELDS, MiniChart } from "@/components/MiniChart";
import { Flash, Logo, Submit } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import {
  CANCEL_HOURS, MAX_ABSENCES, addDays, fmtDate, fmtDayLong, fmtTime, istanbulDate, monthKey, monthLabel, monthRange,
} from "@/lib/utils";
import { bookSlot, cancelMyBooking, changePassword } from "./actions";

export const dynamic = "force-dynamic";

type Slot = { id: string; starts_at: string; duration_min: number; capacity: number; is_open: boolean; title: string; booked_count: number; my_booking_id: string | null };

const ATT: Record<string, [string, string]> = {
  present: ["Geldi", "bg-sage/15 text-sage"],
  absent: ["Gelmedi", "bg-red-100 text-red-700"],
  excused: ["Mazeretli / İptal", "bg-black/5 text-black/55"],
  pending: ["Bekliyor", "bg-amber-100 text-amber-800"],
};

export default async function MemberPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { ok, err } = await searchParams;
  const { supabase, user, profile } = await requireMember();
  const today = istanbulDate();
  const mk = monthKey();
  const { start, end } = monthRange(mk);
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();

  const [slotsRes, absRes, histRes, measRes, notifRes] = await Promise.all([
    supabase.rpc("get_slots", { p_from: new Date().toISOString(), p_to: `${addDays(today, 15)}T00:00:00+03:00` }),
    supabase
      .from("bookings")
      .select("id, class_slots!inner(starts_at)")
      .eq("member_id", user.id)
      .eq("attendance", "absent")
      .gte("class_slots.starts_at", start)
      .lt("class_slots.starts_at", end),
    supabase
      .from("bookings")
      .select("id, status, attendance, class_slots!inner(starts_at, title)")
      .eq("member_id", user.id)
      .lt("class_slots.starts_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(40),
    supabase.from("measurements").select("*").eq("member_id", user.id).order("measured_at", { ascending: true }),
    supabase
      .from("notifications")
      .select("id, title, body, created_at, target_member_id, class_slots(starts_at)")
      .gte("created_at", weekAgo)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const { data: balRows } = await supabase.rpc("lesson_balance", { p_member: user.id });
  const bal = (balRows as any[] | null)?.[0];
  const hasPkg = bal && bal.total > 0;
  const slots = (slotsRes.data ?? []) as Slot[];
  const mine = slots.filter((s) => s.my_booking_id);
  const absences = absRes.data?.length ?? 0;
  const history = ((histRes.data ?? []) as any[])
    .filter((b) => b.status === "booked" || b.attendance === "absent")
    .sort((a, b) => b.class_slots.starts_at.localeCompare(a.class_slots.starts_at))
    .slice(0, 12);
  const meas = (measRes.data ?? []) as any[];
  const notifs = ((notifRes.data ?? []) as any[]).filter(
    (n) => !n.class_slots || new Date(n.class_slots.starts_at) > new Date(),
  );

  const byDay = new Map<string, Slot[]>();
  for (const s of slots) {
    const k = istanbulDate(new Date(s.starts_at));
    byDay.set(k, [...(byDay.get(k) ?? []), s]);
  }
  const cancelLimit = Date.now() + CANCEL_HOURS * 3600e3;
  const absColor = absences > MAX_ABSENCES ? "text-red-600" : absences === MAX_ABSENCES ? "text-amber-600" : "text-sage";

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-16">
      <Flash ok={ok} err={err} />
      <div className="hero-band -mx-4 -mt-4 rounded-b-[2rem] px-5 pb-16 pt-5 shadow-[0_12px_30px_-14px_rgba(255,90,95,.6)]">
        <header className="flex items-center justify-between">
          <Logo small light />
          <form action={logout}>
            <button className="btn btn-sm press bg-white/20 text-white hover:bg-white/30">Çıkış</button>
          </form>
        </header>
        <h1 className="mt-5 text-3xl font-black tracking-tight">Merhaba {profile.full_name.split(" ")[0]} 👋</h1>
        {!profile.active && (
          <p className="mt-2 rounded-xl bg-white/90 p-3 text-sm text-amber-900">
            Üyeliğin şu an pasif görünüyor. Yeni rezervasyon için stüdyo ile iletişime geç.
          </p>
        )}
      </div>

      <div className="relative -mt-12 space-y-4">
      {hasPkg && (
        <section className={`card flex items-center gap-4 ${bal.remaining <= 0 ? "ring-2 ring-red-300" : ""}`}>
          <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${bal.remaining <= 0 ? "#DC2626" : bal.remaining <= 2 ? "#F59E0B" : "#14B8A6"} 0 ${Math.max(0, Math.min(1, bal.remaining / Math.max(1, bal.total))) * 100}%, #F3E6E1 0)` }}>
            <div className={`grid h-[62px] w-[62px] place-items-center rounded-full bg-white text-3xl font-black ${bal.remaining <= 0 ? "text-red-600" : bal.remaining <= 2 ? "text-amber-600" : "text-sage"}`}>{Math.max(0, bal.remaining)}</div>
          </div>
          <div>
            <div className="label">Kalan ders hakkın</div>
            <div className="font-bold">{bal.total} derslik paketinden {bal.used} derse geldin</div>
            <div className="text-xs text-black/50">{bal.remaining <= 0 ? "Paketin bitti, yeni paket için stüdyoyla konuş." : bal.booked ? `${bal.booked} ileri tarihli rezervasyonun var.` : "Derse geldiğin her seferde 1 ders düşer."}</div>
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3">
        <div className="card">
          <div className="label">{monthLabel(mk)} devamsızlık</div>
          <div className={`text-3xl font-black ${absColor}`}>
            {absences}
            <span className="text-lg text-black/35"> / {MAX_ABSENCES}</span>
          </div>
          <div className="text-xs text-black/50">
            {absences > MAX_ABSENCES
              ? "Aylık hakkını aştın"
              : `${MAX_ABSENCES - absences} hakkın kaldı`}
          </div>
        </div>
        <div className="card">
          <div className="label">Yaklaşan dersim</div>
          {mine[0] ? (
            <>
              <div className="text-xl font-black">{fmtTime(mine[0].starts_at)}</div>
              <div className="text-xs text-black/55 capitalize">{fmtDayLong(mine[0].starts_at)}</div>
            </>
          ) : (
            <div className="text-sm text-black/50">Henüz rezervasyonun yok</div>
          )}
        </div>
      </section>
      </div>

      <LiveNotifications initial={notifs} userId={user.id} />

      {mine.length > 0 && (
        <section className="card">
          <h2 className="h2 mb-2">Rezervasyonlarım</h2>
          <ul className="divide-y divide-black/5">
            {mine.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                <div>
                  <div className="font-semibold capitalize">{fmtDayLong(s.starts_at)} · {fmtTime(s.starts_at)}</div>
                  <div className="text-xs text-black/50">{s.title} · {s.duration_min} dk</div>
                </div>
                {new Date(s.starts_at).getTime() > cancelLimit ? (
                  <form action={cancelMyBooking}>
                    <input type="hidden" name="booking_id" value={s.my_booking_id!} />
                    <Submit className="btn-ghost btn-sm" confirm="Rezervasyonu iptal etmek istiyor musun?">İptal et</Submit>
                  </form>
                ) : (
                  <span className="text-[11px] text-black/40">İptal için stüdyoyu ara</span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-black/45">Derse {CANCEL_HOURS} saatten fazla varken uygulamadan iptal edebilirsin. Haber vermeden gelmemek devamsızlık sayılır.</p>
        </section>
      )}

      <section id="dersler" className="card">
        <h2 className="h2">Ders saatleri</h2>
        <p className="muted mb-3">Önümüzdeki 2 hafta · her ders en fazla 4 kişi</p>
        {byDay.size === 0 && <p className="muted">Şu an açık ders yok.</p>}
        <div className="space-y-4">
          {[...byDay.entries()].map(([day, list]) => (
            <div key={day}>
              <div className="mb-1.5 text-sm font-bold capitalize text-black/70">{fmtDayLong(list[0].starts_at)}</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {list.map((s) => {
                  const left = s.capacity - s.booked_count;
                  const isMine = !!s.my_booking_id;
                  return (
                    <form key={s.id} action={bookSlot}
                      className={`rounded-xl border p-2.5 ${isMine ? "border-sage bg-sage/10" : left > 0 ? "border-black/10 bg-white" : "border-transparent bg-black/5 opacity-60"}`}>
                      <input type="hidden" name="slot_id" value={s.id} />
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-black">{fmtTime(s.starts_at)}</span>
                        <span className="text-[11px] text-black/45">{s.title}</span>
                      </div>
                      <div className="my-1.5 flex gap-1">
                        {Array.from({ length: s.capacity }).map((_, i) => (
                          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < s.booked_count ? "bg-clay" : "bg-black/10"}`} />
                        ))}
                      </div>
                      {isMine ? (
                        <div className="text-xs font-bold text-sage">✓ Kayıtlısın</div>
                      ) : left > 0 ? (
                        <Submit className="btn-primary btn-sm w-full">{left} yer · Rezerve et</Submit>
                      ) : (
                        <div className="text-xs font-semibold text-black/50">Dolu</div>
                      )}
                    </form>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="h2">Vücut gelişimim</h2>
          {meas.length >= 2 && <a href="/uye/gelisim" className="btn-primary btn-sm press">🎬 3D gelişimimi izle</a>}
        </div>
        {meas.length === 0 ? (
          <p className="muted">Henüz ölçüm girilmemiş. İlk ölçümün stüdyoda alınacak.</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {MEASURE_FIELDS
                .map((f) => ({ f, pts: meas.filter((m) => m[f.key] != null).map((m) => ({ x: fmtDate(m.measured_at), y: Number(m[f.key]) })) }))
                .filter((x) => x.pts.length > 0)
                .map(({ f, pts }) => <MiniChart key={f.key} label={f.label} unit={f.unit} points={pts} />)}
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-clay">Tüm ölçümleri göster ({meas.length})</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="tbl">
                  <thead><tr><th>Tarih</th>{MEASURE_FIELDS.map((f) => <th key={f.key}>{f.label}</th>)}</tr></thead>
                  <tbody>
                    {[...meas].reverse().map((m) => (
                      <tr key={m.id}><td>{fmtDate(m.measured_at)}</td>{MEASURE_FIELDS.map((f) => <td key={f.key}>{m[f.key] ?? "—"}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </section>

      <section className="card">
        <h2 className="h2 mb-2">Ders geçmişim</h2>
        {history.length === 0 ? (
          <p className="muted">Henüz geçmiş ders yok.</p>
        ) : (
          <ul className="divide-y divide-black/5">
            {history.map((b) => {
              const [t, c] = ATT[b.attendance] ?? ATT.pending;
              return (
                <li key={b.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="capitalize">{fmtDayLong(b.class_slots.starts_at)} · {fmtTime(b.class_slots.starts_at)}</span>
                  <span className={`badge ${c}`}>{t}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <details className="card">
        <summary className="cursor-pointer font-semibold">Şifremi değiştir</summary>
        <form action={changePassword} className="mt-3 flex gap-2">
          <input name="password" type="password" minLength={6} className="input" placeholder="Yeni şifre (en az 6 karakter)" required />
          <Submit className="btn-dark">Kaydet</Submit>
        </form>
      </details>
    </main>
  );
}
