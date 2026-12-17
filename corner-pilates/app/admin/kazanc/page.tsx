import { Back } from "@/components/Back";
import { CountUp, Tilt } from "@/components/fx";
import { PinPad } from "@/components/PinPad";
import { Flash, Submit } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { isFinanceUnlocked } from "@/lib/finance";
import { fmtDate, istanbulDate, monthKey, monthLabel } from "@/lib/utils";
import { addPayment, lockFinance, setFee } from "../actions";

export const dynamic = "force-dynamic";

const shift = (k: string, d: number) => {
  const [y, m] = k.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7);
};
const tlx = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 0 });

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ ay?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const mk = sp.ay && /^\d{4}-\d{2}$/.test(sp.ay) ? sp.ay : monthKey();
  const here = `/admin/kazanc?ay=${mk}`;

  if (!(await isFinanceUnlocked())) {
    return (
      <div className="py-10">
        <Flash ok={sp.ok} err={sp.err} />
        <PinPad back={here} />
      </div>
    );
  }

  const months = Array.from({ length: 12 }, (_, i) => shift(mk, i - 11));
  const [payRes, memRes] = await Promise.all([
    supabase.from("payments").select("id, member_id, amount, period, paid_at, method, profiles(full_name)").gte("period", months[0]).lte("period", mk).order("paid_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name, monthly_fee, active").eq("role", "member").order("full_name"),
  ]);
  const pays = (payRes.data ?? []) as any[];
  const members = (memRes.data ?? []) as any[];
  const active = members.filter((m) => m.active);

  const byMonth = new Map(months.map((k) => [k, 0]));
  for (const p of pays) byMonth.set(p.period, (byMonth.get(p.period) ?? 0) + Number(p.amount));
  const cur = pays.filter((p) => p.period === mk);
  const collected = cur.reduce((a, p) => a + Number(p.amount), 0);
  const expected = active.reduce((a, m) => a + Number(m.monthly_fee ?? 0), 0);
  const paidBy = new Map<string, number>();
  for (const p of cur) paidBy.set(p.member_id, (paidBy.get(p.member_id) ?? 0) + Number(p.amount));
  const outstanding = active.reduce((a, m) => a + Math.max(0, Number(m.monthly_fee ?? 0) - (paidBy.get(m.id) ?? 0)), 0);
  const rate = expected ? Math.round((collected / expected) * 100) : 0;
  const prev = byMonth.get(shift(mk, -1)) ?? 0;
  const growth = prev ? Math.round(((collected - prev) / prev) * 100) : null;
  const max = Math.max(1, ...byMonth.values());
  const methods = new Map<string, number>();
  for (const p of cur) methods.set(p.method || "Diğer", (methods.get(p.method || "Diğer") ?? 0) + Number(p.amount));

  const kpis = [
    { l: "Bu ay tahsilat", v: collected, pre: "₺", sub: growth == null ? "Geçen ayla kıyas yok" : `${growth >= 0 ? "▲" : "▼"} %${Math.abs(growth)} geçen aya göre`, c: "text-sage" },
    { l: "Beklenen (aylık ücretler)", v: expected, pre: "₺", sub: `${active.length} aktif üye`, c: "text-ink" },
    { l: "Tahsil oranı", v: rate, suf: "%", sub: "Tahsilat / beklenen", c: "text-clay" },
    { l: "Bekleyen alacak", v: outstanding, pre: "₺", sub: "Ödemesi eksik üyeler", c: outstanding ? "text-red-600" : "text-sage" },
  ];

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} err={sp.err} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Kazanç Takibi</h1>
          <p className="muted">🔓 Kilit 30 dk açık kalır</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl bg-white/80 p-1 shadow-sm ring-1 ring-black/5">
            <a href={`/admin/kazanc?ay=${shift(mk, -1)}`} className="btn-ghost btn-sm">←</a>
            <span className="w-32 text-center text-sm font-bold capitalize">{monthLabel(mk)}</span>
            <a href={`/admin/kazanc?ay=${shift(mk, 1)}`} className="btn-ghost btn-sm">→</a>
          </div>
          <form action={lockFinance}><Back to="/admin/kazanc" /><Submit className="btn-dark btn-sm press">🔒 Kilitle</Submit></form>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k, i) => (
          <div key={k.l} className="reveal" style={{ ["--i" as any]: i }}>
            <Tilt className="h-full">
              <div className="label">{k.l}</div>
              <div className={`text-3xl font-black tracking-tight ${k.c}`} style={{ transform: "translateZ(30px)" }}>
                <CountUp to={k.v} prefix={k.pre ?? ""} suffix={k.suf ?? ""} />
              </div>
              <div className="text-xs text-black/50">{k.sub}</div>
            </Tilt>
          </div>
        ))}
      </section>

      {/* 12 aylık 3D sütun grafik */}
      <section className="card3d reveal">
        <h2 className="h2">Son 12 ay kazanç</h2>
        <div className="mt-6 flex h-64 items-end gap-2 sm:gap-3" style={{ perspective: "900px" }}>
          {months.map((k, i) => {
            const v = byMonth.get(k) ?? 0;
            const h = Math.max(2, (v / max) * 100);
            const isCur = k === mk;
            return (
              <a key={k} href={`/admin/kazanc?ay=${k}`} className="group flex h-full flex-1 flex-col items-center justify-end">
                <div className="mb-1 text-[10px] font-bold text-black/50 opacity-0 transition group-hover:opacity-100 sm:opacity-100">{v ? `${tlx(v / 1000)}b` : ""}</div>
                <div className="bar3d relative w-full rounded-t-lg transition group-hover:-translate-y-1"
                  style={{
                    ["--i" as any]: i,
                    height: `${h}%`,
                    background: isCur ? "linear-gradient(180deg,#c47452,#8b4a30)" : "linear-gradient(180deg,#7d9273,#4d5f46)",
                    boxShadow: `6px 0 0 ${isCur ? "#6f3a25" : "#3c4a37"}, 0 -6px 0 ${isCur ? "#d99272" : "#9db394"}, 0 12px 24px -10px rgba(0,0,0,.35)`,
                    transform: "rotateX(8deg)",
                  }} />
                <div className={`mt-2 text-[10px] font-semibold capitalize ${isCur ? "text-clay" : "text-black/45"}`}>{monthLabel(k).split(" ")[0].slice(0, 3)}</div>
              </a>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* ÜYE FİYATLARI */}
        <section className="card3d reveal lg:col-span-2">
          <h2 className="h2 mb-1">Üye fiyatları & <span className="capitalize">{monthLabel(mk)}</span> ödemeleri</h2>
          <p className="muted mb-3">Fiyatı değiştirip kaydet, ödeyeni tek tıkla “Ödendi” yap.</p>
          <ul className="space-y-2">
            {active.map((m) => {
              const paid = paidBy.get(m.id) ?? 0;
              const fee = Number(m.monthly_fee ?? 0);
              const ok = fee > 0 ? paid >= fee : paid > 0;
              const pct = fee ? Math.min(100, (paid / fee) * 100) : paid ? 100 : 0;
              return (
                <li key={m.id} className="rounded-2xl bg-white px-3 py-2.5 ring-1 ring-black/5">
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={`/admin/uyeler/${m.id}`} className="min-w-32 flex-1 font-semibold hover:text-clay">{m.full_name}</a>
                    <form action={setFee} className="flex items-center gap-1">
                      <Back to={here} />
                      <input type="hidden" name="id" value={m.id} />
                      <span className="text-sm text-black/45">₺</span>
                      <input name="fee" defaultValue={m.monthly_fee ?? ""} inputMode="decimal" placeholder="Fiyat" className="input w-24 px-2 py-1.5" />
                      <Submit className="btn-ghost btn-sm">Kaydet</Submit>
                    </form>
                    {ok ? (
                      <span className="badge bg-sage/15 px-3 py-1.5 text-sage">✓ Ödendi ₺{tlx(paid)}</span>
                    ) : (
                      <form action={addPayment}>
                        <Back to={here} />
                        <input type="hidden" name="member_id" value={m.id} />
                        <input type="hidden" name="amount" value={Math.max(0, fee - paid) || ""} />
                        <input type="hidden" name="period" value={mk} />
                        <input type="hidden" name="paid_at" value={istanbulDate()} />
                        <input type="hidden" name="method" value="Nakit" />
                        <Submit className="btn-sage btn-sm press" >{fee ? `Ödendi yap (₺${tlx(fee - paid)})` : "Önce fiyat gir"}</Submit>
                      </form>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/5">
                    <div className={`h-full rounded-full ${ok ? "bg-sage" : "bg-clay"}`} style={{ width: `${pct}%`, transition: "width 1s" }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-black/45">Farklı tutar/yöntem için üye detayındaki ödeme formunu kullan.</p>
        </section>

        <div className="space-y-4">
          <section className="card3d reveal">
            <h2 className="h2 mb-3">Ödeme yöntemleri</h2>
            {[...methods.entries()].map(([k, v]) => (
              <div key={k} className="mb-2">
                <div className="flex justify-between text-sm"><span>{k}</span><b>₺{tlx(v)}</b></div>
                <div className="h-2 rounded-full bg-black/5"><div className="h-full rounded-full bg-ink" style={{ width: `${(v / Math.max(1, collected)) * 100}%` }} /></div>
              </div>
            ))}
            {!methods.size && <p className="muted">Bu ay ödeme yok</p>}
          </section>
          <section className="card3d reveal">
            <h2 className="h2 mb-2">Son ödemeler</h2>
            <ul className="divide-y divide-black/5 text-sm">
              {pays.slice(0, 8).map((p) => (
                <li key={p.id} className="flex justify-between py-1.5">
                  <span>{p.profiles?.full_name}<span className="block text-xs text-black/45">{fmtDate(p.paid_at)} · {p.method}</span></span>
                  <b>₺{tlx(Number(p.amount))}</b>
                </li>
              ))}
              {!pays.length && <li className="muted">Kayıt yok</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
