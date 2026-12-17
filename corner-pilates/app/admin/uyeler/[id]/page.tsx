import Link from "next/link";
import { notFound } from "next/navigation";
import { Back } from "@/components/Back";
import { ResetPwButton } from "@/components/Credentials";
import { MeasureSheet } from "@/components/MeasureSheet";
import { Flash, Submit } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { isFinanceUnlocked } from "@/lib/finance";
import { LOW_CREDIT, loadBalances } from "@/lib/credits";
import { MAX_ABSENCES, MAX_MAKEUPS, fmtDate, fmtDayLong, fmtTime, istanbulDate, monthKey, monthLabel, prettyPhone, tl } from "@/lib/utils";
import { addPackage, addPayment, deleteMember, deletePackage, deletePayment, resetPassword, unlockFinance, updateMember } from "../../actions";

export const dynamic = "force-dynamic";

const ATT: Record<string, [string, string]> = {
  present: ["Geldi", "bg-sage/15 text-sage"],
  absent: ["Gelmedi", "bg-red-100 text-red-700"],
  excused: ["Mazeretli", "bg-black/5 text-black/55"],
  pending: ["Bekliyor", "bg-amber-100 text-amber-800"],
};

export default async function MemberDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const fin = await isFinanceUnlocked();
  const here = `/admin/uyeler/${id}`;

  const [pRes, bRes, payRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).single(),
    supabase.from("bookings").select("id, status, attendance, is_makeup, class_slots!inner(starts_at, title)").eq("member_id", id).order("created_at", { ascending: false }).limit(200),
    fin ? supabase.from("payments").select("*").eq("member_id", id).order("paid_at", { ascending: false }) : Promise.resolve({ data: [] as any[] }),
  ]);
  const m = pRes.data as any;
  if (!m) notFound();
  const [{ data: pkgs }, bals] = await Promise.all([
    supabase.from("lesson_packages").select("*").eq("member_id", id).order("starts_on", { ascending: false }),
    loadBalances(supabase, [id]),
  ]);
  const bal = bals.get(id);
  const bookings = ((bRes.data ?? []) as any[]).sort((a, b) => b.class_slots.starts_at.localeCompare(a.class_slots.starts_at));
  const pays = (payRes.data ?? []) as any[];

  const months = new Map<string, { present: number; absent: number; makeup: number }>();
  for (const b of bookings) {
    const k = istanbulDate(new Date(b.class_slots.starts_at)).slice(0, 7);
    const v = months.get(k) ?? { present: 0, absent: 0, makeup: 0 };
    if (b.attendance === "present") v.present++;
    if (b.attendance === "absent") v.absent++;
    if (b.is_makeup && b.status === "booked") v.makeup++;
    months.set(k, v);
  }
  const shown = bookings.filter((b) => b.status === "booked" || b.attendance === "absent").slice(0, 30);
  const totalPaid = pays.reduce((a, p) => a + Number(p.amount), 0);
  const thisMonth = pays.filter((p) => p.period === monthKey()).reduce((a, p) => a + Number(p.amount), 0);

  return (
    <div className="space-y-4">
      <Flash ok={sp.ok} err={sp.err} />
      <Link href="/admin/uyeler" className="text-sm font-semibold text-clay">← Üyeler</Link>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-black tracking-tight">{m.full_name}</h1>
          <a href={`tel:0${m.phone}`} className="muted">{prettyPhone(m.phone)}</a>
        </div>
        {!m.active && <span className="badge bg-black/10">Pasif üye</span>}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <form action={updateMember} className="card3d reveal space-y-2">
          <Back to={here} />
          <input type="hidden" name="id" value={id} />
          <h2 className="h2">Bilgiler</h2>
          <div><label className="label">Ad soyad</label><input name="full_name" defaultValue={m.full_name} className="input" required /></div>
          <div><label className="label">Telefon (giriş)</label><input name="phone" defaultValue={m.phone ?? ""} className="input" inputMode="tel" /></div>
          {fin && <div><label className="label">Aylık ücret (₺) 🔒</label><input name="monthly_fee" defaultValue={m.monthly_fee ?? ""} className="input" inputMode="decimal" /></div>}
          <div><label className="label">Özel not (sadece sen görürsün)</label><textarea name="notes" defaultValue={m.notes ?? ""} rows={3} className="input" placeholder="Sakatlık, hedef, tercih ettiği saatler…" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={m.active} /> Aktif üye</label>
          <Submit className="btn-dark press w-full">Kaydet</Submit>
        </form>

        <div className="card3d reveal md:col-span-2" style={{ ["--i" as any]: 1 }}>
          <h2 className="h2 mb-2">Devam durumu</h2>
          <div className="mb-3 flex flex-wrap gap-2">
            {[...months.entries()].slice(0, 6).map(([k, v]) => (
              <div key={k} className={`rounded-2xl px-3 py-2 text-sm ${v.absent > MAX_ABSENCES ? "bg-red-100" : "bg-sand"}`}>
                <div className="text-xs font-semibold capitalize text-black/55">{monthLabel(k)}</div>
                <div><b>{v.present}</b> geldi · <b className={v.absent >= MAX_ABSENCES ? "text-red-700" : ""}>{v.absent}/{MAX_ABSENCES}</b> devamsız · <b className={v.makeup >= MAX_MAKEUPS ? "text-amber-700" : ""}>{v.makeup}/{MAX_MAKEUPS}</b> telafi</div>
              </div>
            ))}
            {!months.size && <p className="muted">Henüz ders kaydı yok.</p>}
          </div>
          <ul className="max-h-72 divide-y divide-black/5 overflow-y-auto">
            {shown.map((b) => {
              const [t, c] = ATT[b.attendance] ?? ATT.pending;
              return (
                <li key={b.id} className="flex items-center justify-between py-1.5 text-sm">
                  <Link href={`/admin/seanslar?gun=${istanbulDate(new Date(b.class_slots.starts_at))}`} className="capitalize hover:underline">
                    {fmtDayLong(b.class_slots.starts_at)} · {fmtTime(b.class_slots.starts_at)}
                    {b.is_makeup && <span className="badge ml-1 bg-clay/15 text-clay">telafi</span>}
                  </Link>
                  <span className={`badge ${c}`}>{t}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* DERS PAKETİ */}
      <section className="card3d reveal">
        <div className="grid gap-4 md:grid-cols-[auto_1fr] md:items-center">
          <div className={`grid h-36 w-36 place-items-center rounded-[2rem] text-center shadow-[inset_0_-6px_0_rgba(0,0,0,.08)] ${!bal ? "bg-black/5" : bal.remaining <= 0 ? "bg-red-100 text-red-700" : bal.remaining <= LOW_CREDIT ? "bg-amber-100 text-amber-800" : "bg-sage/15 text-sage"}`}>
            <div>
              <div className="text-6xl font-black leading-none">{bal ? Math.max(0, bal.remaining) : "—"}</div>
              <div className="mt-1 text-xs font-bold uppercase tracking-wide">kalan ders</div>
            </div>
          </div>
          <div>
            <h2 className="h2">🎟 Ders paketi</h2>
            {bal ? (
              <p className="muted">Toplam {bal.total} ders · {bal.used} derse geldi · {bal.booked} ileri tarihli rezervasyon{bal.remaining <= 0 ? " · Paket bitti, yeni paket ekleyin" : ""}</p>
            ) : (
              <p className="muted">Henüz paket yok. Aşağıdan örneğin 8 derslik paket tanımlayın.</p>
            )}
            <p className="mt-1 text-xs text-black/45">Yoklamada “Geldi” işaretlenen her ders paketten 1 düşer. “Gelmedi” düşmez, devamsızlık olarak sayılır.</p>
            <form action={addPackage} className="mt-3 flex flex-wrap items-end gap-2 rounded-2xl bg-sand p-3">
              <Back to={here} />
              <input type="hidden" name="member_id" value={id} />
              <div><label className="label">Ders sayısı</label><input name="lessons" inputMode="numeric" defaultValue="8" className="input w-24" required /></div>
              <div><label className="label">Başlangıç</label><input type="date" name="starts_on" defaultValue={istanbulDate()} className="input" /></div>
              <div className="min-w-40 flex-1"><label className="label">Not</label><input name="note" className="input" placeholder="örn. Ocak paketi" /></div>
              <Submit className="btn-sage press">＋ Paket ekle</Submit>
            </form>
            {!!pkgs?.length && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {pkgs.map((p: any) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm ring-1 ring-black/10">
                    <b>{p.lessons} ders</b><span className="text-black/50">{fmtDate(p.starts_on)}{p.note ? ` · ${p.note}` : ""}</span>
                    <form action={deletePackage}><Back to={here} /><input type="hidden" name="id" value={p.id} />
                      <Submit className="text-xs text-black/35 hover:text-red-600" confirm="Bu paket silinsin mi?">✕</Submit>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="card3d reveal">
        <h2 className="mb-4 text-2xl font-bold">📏 Ölçüm Çizelgesi</h2>
        <MeasureSheet memberId={id} back={here} />
      </section>

      {/* ÖDEMELER — ek şifre */}
      <section className="card3d reveal">
        <h2 className="h2 mb-2">Ödemeler & ücret <span className="badge bg-ink text-white">🔒 şifreli</span></h2>
        {!fin ? (
          <form action={unlockFinance} className="flex max-w-sm gap-2">
            <Back to={here} />
            <input name="pin" type="password" inputMode="numeric" className="input" placeholder="Kazanç şifresi" required />
            <Submit className="btn-dark press">Aç</Submit>
          </form>
        ) : (
          <>
            <div className="mb-3 text-sm">Bu ay: <b>{tl(thisMonth)}</b>{m.monthly_fee ? ` / ${tl(m.monthly_fee)}` : ""} · Toplam: <b>{tl(totalPaid)}</b></div>
            <form action={addPayment} className="grid grid-cols-2 gap-2 rounded-2xl bg-sand p-3 sm:grid-cols-6 sm:items-end">
              <Back to={here} />
              <input type="hidden" name="member_id" value={id} />
              <div><label className="label">Tutar (₺)</label><input name="amount" inputMode="decimal" defaultValue={m.monthly_fee ?? ""} className="input" required /></div>
              <div><label className="label">Ödeme tarihi</label><input type="date" name="paid_at" defaultValue={istanbulDate()} className="input" /></div>
              <div><label className="label">Hangi ay için</label><input type="month" name="period" defaultValue={monthKey()} className="input" /></div>
              <div><label className="label">Yöntem</label>
                <select name="method" className="input"><option>Nakit</option><option>Kredi kartı</option><option>Havale/EFT</option><option>Diğer</option></select>
              </div>
              <div><label className="label">Not</label><input name="note" className="input" placeholder="örn. 8 derslik paket" /></div>
              <Submit className="btn-primary press">Ödeme ekle</Submit>
            </form>
            <table className="tbl mt-3">
              <thead><tr><th>Tarih</th><th>Dönem</th><th>Tutar</th><th>Yöntem</th><th>Not</th><th></th></tr></thead>
              <tbody>
                {pays.map((p) => (
                  <tr key={p.id}>
                    <td>{fmtDate(p.paid_at)}</td><td className="capitalize">{monthLabel(p.period)}</td><td className="font-semibold">{tl(p.amount)}</td>
                    <td>{p.method}</td><td className="text-xs text-black/55">{p.note}</td>
                    <td><form action={deletePayment}><Back to={here} /><input type="hidden" name="id" value={p.id} />
                      <Submit className="text-xs text-black/35 hover:text-red-600" confirm="Ödeme kaydı silinsin mi?">Sil</Submit></form></td>
                  </tr>
                ))}
                {!pays.length && <tr><td colSpan={6} className="py-4 text-center text-black/45">Ödeme kaydı yok</td></tr>}
              </tbody>
            </table>
          </>
        )}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <div className="card3d space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold">🔑 Giriş şifresi</div>
              <div className="text-sm text-black/55">Otomatik 6 haneli yeni şifre oluştur ve WhatsApp’la gönder</div>
            </div>
            <ResetPwButton memberId={id} name={m.full_name} label="Yeni şifre oluştur" className="btn-dark press" />
          </div>
          <details>
            <summary className="cursor-pointer text-xs font-semibold text-black/45">Şifreyi elle belirle</summary>
            <form action={resetPassword} className="mt-2 flex gap-2">
              <Back to={here} />
              <input type="hidden" name="id" value={id} />
              <input name="password" className="input" minLength={6} placeholder="En az 6 karakter" required />
              <Submit className="btn-ghost press">Kaydet</Submit>
            </form>
          </details>
        </div>
        <form action={deleteMember} className="card3d flex items-center justify-between gap-2">
          <Back to={here} />
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-black/60">Üyeyi kalıcı sil. Ayrılan üyeler için “Aktif” kutusunu kaldırmak daha iyidir.</p>
          <Submit className="btn press bg-red-600 text-white" confirm={`${m.full_name} ve TÜM kayıtları kalıcı silinecek. Emin misin?`}>🗑 Sil</Submit>
        </form>
      </section>
    </div>
  );
}
