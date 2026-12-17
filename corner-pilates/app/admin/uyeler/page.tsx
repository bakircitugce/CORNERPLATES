import Link from "next/link";
import { Back } from "@/components/Back";
import { MeasureSheet } from "@/components/MeasureSheet";
import { ModalShell } from "@/components/Modal";
import { Flash, Submit } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { isFinanceUnlocked } from "@/lib/finance";
import { MAX_ABSENCES, MAX_MAKEUPS, monthKey, monthRange, normKey, prettyPhone, tl } from "@/lib/utils";
import { createMember, deleteMember } from "../actions";

export const dynamic = "force-dynamic";

type SP = { q?: string; filtre?: string; olcum?: string; yeni?: string; ok?: string; err?: string };

export default async function MembersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const fin = await isFinanceUnlocked();
  const mk = monthKey();
  const mr = monthRange(mk);

  const [mRes, aRes, pRes, measRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("role", "member").order("full_name"),
    supabase.from("bookings").select("member_id, attendance, is_makeup, status, class_slots!inner(starts_at)").gte("class_slots.starts_at", mr.start).lt("class_slots.starts_at", mr.end),
    fin ? supabase.from("payments").select("member_id, amount").eq("period", mk) : Promise.resolve({ data: [] as any[] }),
    supabase.from("measurements").select("member_id"),
  ]);
  const abs = new Map<string, number>(), pres = new Map<string, number>(), mku = new Map<string, number>(), paid = new Map<string, number>(), mc = new Map<string, number>();
  const inc = (m: Map<string, number>, k: string, v = 1) => m.set(k, (m.get(k) ?? 0) + v);
  for (const b of (aRes.data ?? []) as any[]) {
    if (b.attendance === "absent") inc(abs, b.member_id);
    if (b.attendance === "present") inc(pres, b.member_id);
    if (b.is_makeup && b.status === "booked") inc(mku, b.member_id);
  }
  for (const p of (pRes.data ?? []) as any[]) inc(paid, p.member_id, Number(p.amount));
  for (const m of measRes.data ?? []) inc(mc, m.member_id);

  let list = (mRes.data ?? []) as any[];
  const q = normKey(sp.q ?? "");
  if (q) list = list.filter((m) => normKey(m.full_name).includes(q) || (m.phone ?? "").includes(q));
  if (sp.filtre === "devamsizlik") list = list.filter((m) => (abs.get(m.id) ?? 0) >= MAX_ABSENCES);
  if (sp.filtre === "telafi") list = list.filter((m) => (mku.get(m.id) ?? 0) >= MAX_MAKEUPS);
  if (sp.filtre === "pasif") list = list.filter((m) => !m.active);

  const qs = new URLSearchParams(Object.entries({ q: sp.q, filtre: sp.filtre }).filter(([, v]) => v) as any).toString();
  const base = `/admin/uyeler${qs ? `?${qs}` : ""}`;
  const withParam = (k: string, v: string) => `/admin/uyeler?${new URLSearchParams({ ...(Object.fromEntries(new URLSearchParams(qs))), [k]: v }).toString()}`;
  const measMember = sp.olcum ? (mRes.data ?? []).find((m: any) => m.id === sp.olcum) : null;

  return (
    <div className="space-y-4">
      <Flash ok={sp.ok} err={sp.err} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Üyeler</h1>
          <p className="muted">{list.length} üye listeleniyor</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/ice-aktar" className="btn-ghost press">📥 Excel’den aktar</Link>
          <Link href={withParam("yeni", "1")} scroll={false} className="btn-dark press px-5">＋ Üye Ekle</Link>
        </div>
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} className="input max-w-xs" placeholder="🔍 İsim veya telefon ara" />
        <select name="filtre" defaultValue={sp.filtre ?? ""} className="input w-auto">
          <option value="">Tümü</option>
          <option value="devamsizlik">Devamsızlık sınırında / aşan</option>
          <option value="telafi">Telafi hakkı dolan</option>
          <option value="pasif">Pasif üyeler</option>
        </select>
        <button className="btn-ghost press">Filtrele</button>
      </form>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((m, i) => {
          const a = abs.get(m.id) ?? 0, t = mku.get(m.id) ?? 0;
          const initials = m.full_name.split(" ").map((x: string) => x[0]).slice(0, 2).join("").toLocaleUpperCase("tr");
          const due = fin && Number(m.monthly_fee ?? 0) > 0 ? (paid.get(m.id) ?? 0) >= Number(m.monthly_fee) : null;
          return (
            <div key={m.id} className={`card3d reveal group ${m.active ? "" : "opacity-60"}`} style={{ ["--i" as any]: i % 12 }}>
              <div className="flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-clay to-clay-dark text-lg font-black text-white shadow-[0_4px_0_#6f3a25,0_10px_20px_-8px_rgba(0,0,0,.4)] transition group-hover:-translate-y-0.5">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/uyeler/${m.id}`} className="block truncate text-lg font-bold hover:text-clay">{m.full_name}</Link>
                  <div className="text-sm text-black/50">{prettyPhone(m.phone)}{!m.active && " · pasif"}</div>
                </div>
                <div className="flex gap-1">
                  <Link href={withParam("olcum", m.id)} scroll={false} title="Ölçüm çizelgesi" className="grid h-9 w-9 place-items-center rounded-xl bg-sand transition hover:-translate-y-0.5 hover:bg-linen">📏</Link>
                  <Link href={`/admin/uyeler/${m.id}`} title="Düzenle" className="grid h-9 w-9 place-items-center rounded-xl bg-sand transition hover:-translate-y-0.5 hover:bg-linen">✏️</Link>
                  <form action={deleteMember}>
                    <Back to={base} />
                    <input type="hidden" name="id" value={m.id} />
                    <Submit className="grid h-9 w-9 place-items-center rounded-xl bg-red-50 transition hover:-translate-y-0.5 hover:bg-red-100" confirm={`${m.full_name} ve tüm kayıtları (ölçüm, ödeme, ders geçmişi) KALICI silinecek. Emin misin?`}>🗑</Submit>
                  </form>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="badge bg-sage/10 px-2.5 py-1 text-sage">Bu ay {pres.get(m.id) ?? 0} ders</span>
                <span className={`badge px-2.5 py-1 ${a > MAX_ABSENCES ? "bg-red-100 text-red-700" : a === MAX_ABSENCES ? "bg-red-50 text-red-600" : a ? "bg-amber-100 text-amber-800" : "bg-sage/10 text-sage"}`}>Devamsızlık {a}/{MAX_ABSENCES}</span>
                <span className={`badge px-2.5 py-1 ${t >= MAX_MAKEUPS ? "bg-amber-200 text-amber-900" : "bg-black/5 text-black/60"}`}>Telafi {t}/{MAX_MAKEUPS}</span>
                <span className="badge bg-linen px-2.5 py-1">📏 {mc.get(m.id) ?? 0} ölçüm</span>
                {due !== null && <span className={`badge px-2.5 py-1 ${due ? "bg-sage/15 text-sage" : "bg-red-100 text-red-700"}`}>{due ? "Ödendi" : "Ödeme eksik"}</span>}
              </div>
            </div>
          );
        })}
        {!list.length && <div className="card3d muted col-span-full text-center">Kayıt yok</div>}
      </div>

      {/* YENİ ÜYE MODALI */}
      {sp.yeni && (
        <ModalShell title="Yeni Üye" subtitle="Üye telefon numarası ve şifresiyle giriş yapar." closeHref={base} wide={false}>
          <form action={createMember} className="space-y-3">
            <Back to={base} />
            <div><label className="label">Ad soyad</label><input name="full_name" className="input" required autoFocus /></div>
            <div><label className="label">Telefon</label><input name="phone" className="input" inputMode="tel" placeholder="05xx xxx xx xx" required /></div>
            <div><label className="label">Şifre</label><input name="password" className="input" placeholder="Boş bırakırsan: telefonun son 6 hanesi" /></div>
            {fin ? (
              <div><label className="label">Aylık ücret (₺) 🔒</label><input name="monthly_fee" className="input" inputMode="decimal" /></div>
            ) : (
              <p className="rounded-xl bg-sand px-3 py-2 text-xs text-black/55">🔒 Ücret bilgisi için Kazanç kilidini açın (sonra üye detayından da girebilirsin).</p>
            )}
            <Submit className="btn-dark press w-full py-3">Üyeyi ekle</Submit>
          </form>
        </ModalShell>
      )}

      {/* ÖLÇÜM ÇİZELGESİ MODALI */}
      {measMember && (
        <ModalShell title={`${measMember.full_name} — Ölçüm Çizelgesi`} subtitle="Tarih bazında vücut ölçülerini kaydedin ve gelişimi takip edin." closeHref={base}>
          <MeasureSheet memberId={measMember.id} back={withParam("olcum", measMember.id)} />
        </ModalShell>
      )}
      {fin && <p className="text-right text-xs text-black/40">Bu ay tahsilat: {tl([...paid.values()].reduce((a, b) => a + b, 0))}</p>}
    </div>
  );
}
