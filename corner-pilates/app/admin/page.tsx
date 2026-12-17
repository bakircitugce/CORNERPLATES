import Link from "next/link";
import { Back } from "@/components/Back";
import { CountUp, Tilt } from "@/components/fx";
import { Flash, Submit } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { LOW_CREDIT, loadBalances } from "@/lib/credits";
import { MAX_ABSENCES, MAX_MAKEUPS, dayRange, fmtDayLong, istanbulDate, monthKey, monthLabel, monthRange } from "@/lib/utils";
import { changeMyPassword, deleteNotification, sendAnnouncement } from "./actions";

export const dynamic = "force-dynamic";

const shiftMonth = (k: string, d: number) => {
  const [y, m] = k.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return t.toISOString().slice(0, 7);
};

export default async function Overview({ searchParams }: { searchParams: Promise<{ ay?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const today = istanbulDate();
  const mk = sp.ay && /^\d{4}-\d{2}$/.test(sp.ay) ? sp.ay : monthKey();
  const mr = monthRange(mk);
  const dr = dayRange(today);
  const here = `/admin?ay=${mk}`;

  const [todayRes, memRes, monthRes, notifRes] = await Promise.all([
    supabase.from("class_slots").select("id, capacity, is_open, bookings(status)").gte("starts_at", dr.start).lt("starts_at", dr.end),
    supabase.from("profiles").select("id, full_name, active").eq("role", "member").order("full_name"),
    supabase
      .from("bookings")
      .select("member_id, attendance, is_makeup, status, class_slots!inner(starts_at)")
      .gte("class_slots.starts_at", mr.start)
      .lt("class_slots.starts_at", mr.end),
    supabase.from("notifications").select("id, title, body, created_at").order("created_at", { ascending: false }).limit(4),
  ]);

  const bals = await loadBalances(supabase);
  const todaySlots = (todayRes.data ?? []) as any[];
  const cap = todaySlots.reduce((a, s) => a + s.capacity, 0);
  const booked = todaySlots.reduce((a, s) => a + (s.bookings ?? []).filter((b: any) => b.status === "booked").length, 0);
  const members = memRes.data ?? [];
  const active = members.filter((m) => m.active);

  const st = new Map<string, { present: number; absent: number; makeup: number }>();
  for (const b of (monthRes.data ?? []) as any[]) {
    const v = st.get(b.member_id) ?? { present: 0, absent: 0, makeup: 0 };
    if (b.attendance === "present") v.present++;
    if (b.attendance === "absent") v.absent++;
    if (b.is_makeup && b.status === "booked") v.makeup++;
    st.set(b.member_id, v);
  }
  const g = (id: string) => st.get(id) ?? { present: 0, absent: 0, makeup: 0 };
  const perfect = active.filter((m) => g(m.id).present > 0 && g(m.id).absent === 0);
  const makeupTakers = active.filter((m) => g(m.id).makeup > 0);
  const makeupFull = active.filter((m) => g(m.id).makeup >= MAX_MAKEUPS);
  const absFull = active.filter((m) => g(m.id).absent >= MAX_ABSENCES);
  const creditLow = active.filter((m) => bals.has(m.id) && bals.get(m.id)!.remaining <= LOW_CREDIT).sort((a, b) => bals.get(a.id)!.remaining - bals.get(b.id)!.remaining);
  const noPackage = active.filter((m) => !bals.has(m.id));
  const totalAbs = active.reduce((a, m) => a + g(m.id).absent, 0);
  const totalMakeup = active.reduce((a, m) => a + g(m.id).makeup, 0);

  const stats = [
    { label: "Bugünkü dersler", value: todaySlots.length, sub: fmtDayLong(`${today}T12:00:00+03:00`), icon: "🗓️", tone: "sage" },
    { label: "Bugünkü doluluk", value: booked, suffix: `/${cap}`, sub: "Toplam kontenjan", icon: "👥", tone: "sage" },
    { label: "Aktif üye", value: active.length, sub: "Kayıtlı ve aktif", icon: "🧘‍♀️", tone: "sage" },
    { label: "Bu ay devamsızlık", value: totalAbs, sub: monthLabel(mk), icon: "📉", tone: "red" },
    { label: "Kullanılan telafiler", value: totalMakeup, sub: monthLabel(mk), icon: "🔄", tone: "amber" },
    { label: "Bugün boş yer", value: Math.max(0, cap - booked), sub: "Müsait kontenjan", icon: "✨", tone: "sage" },
  ];
  const toneBg: Record<string, string> = { sage: "bg-sage/12 text-sage", red: "bg-red-100 text-red-600", amber: "bg-amber-100 text-amber-700" };

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} err={sp.err} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Genel Bakış</h1>
          <p className="muted">Sadece yönetici görür</p>
        </div>
        <div className="flex items-center gap-1 rounded-2xl bg-white/80 p-1 shadow-sm ring-1 ring-black/5">
          <Link href={`/admin?ay=${shiftMonth(mk, -1)}`} className="btn-ghost btn-sm">←</Link>
          <span className="w-32 text-center text-sm font-bold capitalize">{monthLabel(mk)}</span>
          <Link href={`/admin?ay=${shiftMonth(mk, 1)}`} className="btn-ghost btn-sm">→</Link>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {stats.map((x, i) => (
          <div key={x.label} className="reveal" style={{ ["--i" as any]: i }}>
            <Tilt className="h-full">
              <div className="flex items-start justify-between">
                <div className="label">{x.label}</div>
                <span className={`floaty grid h-11 w-11 place-items-center rounded-2xl text-xl shadow-[inset_0_-3px_0_rgba(0,0,0,.08)] ${toneBg[x.tone]}`} style={{ animationDelay: `${i * 0.3}s` }}>{x.icon}</span>
              </div>
              <div className="mt-1 text-4xl font-black tracking-tight" style={{ transform: "translateZ(30px)" }}>
                <CountUp to={x.value} />
                {x.suffix && <span className="text-2xl text-black/35">{x.suffix}</span>}
              </div>
              <div className="text-xs capitalize text-black/50">{x.sub}</div>
            </Tilt>
          </div>
        ))}
      </section>

      {/* UYARILAR */}
      {(creditLow.length > 0 || noPackage.length > 0) && (
        <section className="reveal rounded-3xl border border-clay/30 bg-white p-5">
          <div className="font-bold">🎟 Ders paketi uyarıları</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {creditLow.map((m) => {
              const r = bals.get(m.id)!.remaining;
              return <Link key={m.id} href={`/admin/uyeler/${m.id}`} className={`badge px-3 py-1 ${r <= 0 ? "warn-pulse bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>{m.full_name} · {r <= 0 ? "paket bitti" : `${r} ders kaldı`}</Link>;
            })}
            {noPackage.map((m) => <Link key={m.id} href={`/admin/uyeler/${m.id}`} className="badge bg-black/5 px-3 py-1 text-black/55">{m.full_name} · paket yok</Link>)}
          </div>
        </section>
      )}

      {(makeupFull.length > 0 || absFull.length > 0) && (
        <section className="grid gap-3 md:grid-cols-2">
          {makeupFull.length > 0 && (
            <div className="warn-pulse reveal rounded-3xl border border-amber-300 bg-amber-50 p-5">
              <div className="font-bold text-amber-900">⚠ Telafi hakkı dolanlar ({MAX_MAKEUPS}/{MAX_MAKEUPS})</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {makeupFull.map((m) => <Link key={m.id} href={`/admin/uyeler/${m.id}`} className="badge bg-white px-3 py-1 text-amber-900 ring-1 ring-amber-300">{m.full_name} · {g(m.id).makeup}</Link>)}
              </div>
            </div>
          )}
          {absFull.length > 0 && (
            <div className="warn-pulse reveal rounded-3xl border border-red-300 bg-red-50 p-5">
              <div className="font-bold text-red-800">⚠ Devamsızlık sınırına ulaşanlar</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {absFull.map((m) => <Link key={m.id} href={`/admin/uyeler/${m.id}`} className="badge bg-white px-3 py-1 text-red-800 ring-1 ring-red-300">{m.full_name} · {g(m.id).absent}/{MAX_ABSENCES}</Link>)}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="grid gap-3 md:grid-cols-2">
        <Tilt max={4} className="reveal">
          <div className="flex items-center justify-between">
            <h2 className="h2">🏆 Bu ay eksiksiz gelenler</h2>
            <span className="text-3xl font-black text-sage"><CountUp to={perfect.length} /></span>
          </div>
          <p className="muted mb-3">En az 1 derse gelip hiç devamsızlık yapmayanlar</p>
          <div className="flex flex-wrap gap-2">
            {perfect.map((m) => <span key={m.id} className="badge bg-sage/15 px-3 py-1 text-sage">{m.full_name} · {g(m.id).present} ders</span>)}
            {!perfect.length && <span className="muted">Henüz yok</span>}
          </div>
        </Tilt>
        <Tilt max={4} className="reveal">
          <div className="flex items-center justify-between">
            <h2 className="h2">🔄 Telafi alanlar</h2>
            <span className="text-3xl font-black text-amber-600"><CountUp to={makeupTakers.length} /></span>
          </div>
          <p className="muted mb-3">Bu ay telafi dersi atanan üyeler</p>
          <div className="flex flex-wrap gap-2">
            {makeupTakers.map((m) => (
              <span key={m.id} className={`badge px-3 py-1 ${g(m.id).makeup >= MAX_MAKEUPS ? "bg-amber-200 text-amber-900" : "bg-amber-100 text-amber-800"}`}>
                {m.full_name} · {g(m.id).makeup}/{MAX_MAKEUPS}
              </span>
            ))}
            {!makeupTakers.length && <span className="muted">Henüz yok</span>}
          </div>
        </Tilt>
      </section>

      <section className="card3d reveal">
        <h2 className="h2">Aylık Devamsızlık & Telafi — <span className="capitalize">{monthLabel(mk)}</span></h2>
        <p className="muted mb-4">Sayaçlar her takvim ayı için ayrı hesaplanır, kullanılmayan telafi hakkı sonraki aya devretmez.</p>
        <ul className="space-y-2">
          {active.map((m, i) => {
            const v = g(m.id);
            const absTone = v.absent > MAX_ABSENCES ? "bg-red-100 text-red-700" : v.absent === MAX_ABSENCES ? "bg-red-50 text-red-600" : v.absent ? "bg-amber-100 text-amber-800" : "bg-sage/12 text-sage";
            const mkTone = v.makeup >= MAX_MAKEUPS ? "bg-amber-200 text-amber-900" : "bg-black/5 text-black/60";
            return (
              <li key={m.id} className="reveal flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/5 bg-white px-4 py-3 transition hover:-translate-y-0.5 hover:shadow-md" style={{ ["--i" as any]: i }}>
                <Link href={`/admin/uyeler/${m.id}`} className="text-lg font-semibold hover:text-clay">{m.full_name}</Link>
                <div className="flex flex-wrap gap-1.5">
                  {bals.get(m.id) && <span className={`badge px-3 py-1 ${bals.get(m.id)!.remaining <= 0 ? "bg-red-100 text-red-700" : bals.get(m.id)!.remaining <= LOW_CREDIT ? "bg-amber-100 text-amber-800" : "bg-sage/15 text-sage"}`}>🎟 Kalan: {Math.max(0, bals.get(m.id)!.remaining)}/{bals.get(m.id)!.total}</span>}
                  <span className="badge bg-sage/10 px-3 py-1 text-sage">Geldi: {v.present}</span>
                  <span className={`badge px-3 py-1 ${absTone}`}>Devamsızlık: {v.absent}/{MAX_ABSENCES}</span>
                  <span className={`badge px-3 py-1 ${mkTone}`}>Kullanılan Telafi: {v.makeup}/{MAX_MAKEUPS}</span>
                  <span className="badge bg-linen px-3 py-1">Kalan Telafi: {Math.max(0, MAX_MAKEUPS - v.makeup)}</span>
                </div>
              </li>
            );
          })}
          {!active.length && <li className="muted">Henüz üye yok</li>}
        </ul>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <Link href="/admin/kazanc" className="reveal">
          <Tilt className="h-full" style={{ background: "linear-gradient(135deg,#1F1B2E,#3a332b)", color: "#fff" }}>
            <div className="text-4xl">🔒</div>
            <div className="mt-2 text-xl font-bold">Aylık kazanç & fiyatlar</div>
            <p className="text-sm text-white/60">Ek şifre ile görüntülenir</p>
            <div className="shine mt-4 h-1.5 rounded-full bg-white/15" />
          </Tilt>
        </Link>
        <form action={sendAnnouncement} className="card3d reveal space-y-2 md:col-span-2">
          <Back to={here} />
          <h2 className="h2">📣 Üyelere bildirim gönder</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <input name="title" className="input" placeholder="Başlık" required />
            <select name="target" className="input" defaultValue="">
              <option value="">Tüm üyeler</option>
              {active.map((m) => <option key={m.id} value={m.id}>Sadece: {m.full_name}</option>)}
            </select>
          </div>
          <textarea name="body" className="input" rows={2} placeholder="Mesaj" required />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Submit className="btn-primary press">Gönder</Submit>
            <div className="flex flex-wrap gap-1">
              {(notifRes.data ?? []).map((n) => (
                <form key={n.id} action={deleteNotification} className="flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-xs">
                  <Back to={here} />
                  <input type="hidden" name="id" value={n.id} />
                  <span className="max-w-40 truncate">{n.title}</span>
                  <Submit className="text-black/35 hover:text-red-600" confirm="Bildirim silinsin mi?">✕</Submit>
                </form>
              ))}
            </div>
          </div>
        </form>
      </section>

      <details className="card3d">
        <summary className="cursor-pointer font-semibold">🔐 Yönetici şifremi değiştir <span className="text-xs font-normal text-black/45">(giriş: kullanıcı adı “admin”)</span></summary>
        <form action={changeMyPassword} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Back to={here} />
          <input name="password" type="password" minLength={6} className="input" placeholder="Yeni şifre (en az 6 karakter)" required />
          <input name="password2" type="password" minLength={6} className="input" placeholder="Yeni şifre tekrar" required />
          <Submit className="btn-dark press">Değiştir</Submit>
        </form>
      </details>
    </div>
  );
}
