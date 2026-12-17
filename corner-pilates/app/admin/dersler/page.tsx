import Link from "next/link";
import { Back } from "@/components/Back";
import { Flash, Submit } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { MAX_CAPACITY, addDays, fmtDayLong, istanbulDate, istanbulTime } from "@/lib/utils";
import { createRecurring, createSlot, deleteSlot, toggleDay, toggleSlot, updateSlot } from "../actions";

export const dynamic = "force-dynamic";
const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

export default async function SlotsPage({ searchParams }: { searchParams: Promise<{ bas?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const today = istanbulDate();
  const from = sp.bas && /^\d{4}-\d{2}-\d{2}$/.test(sp.bas) ? sp.bas : today;
  const to = addDays(from, 14);
  const here = `/admin/dersler?bas=${from}`;

  const { data } = await supabase
    .from("class_slots")
    .select("id, starts_at, duration_min, capacity, is_open, title, bookings(status, profiles(full_name))")
    .gte("starts_at", `${from}T00:00:00+03:00`)
    .lt("starts_at", `${to}T00:00:00+03:00`)
    .order("starts_at");
  const slots = (data ?? []) as any[];
  const byDay = new Map<string, any[]>();
  for (const s of slots) {
    const k = istanbulDate(new Date(s.starts_at));
    byDay.set(k, [...(byDay.get(k) ?? []), s]);
  }

  return (
    <div className="space-y-4">
      <Flash ok={sp.ok} err={sp.err} />
      <h1 className="h1">Ders saatleri</h1>

      <div className="grid gap-3 md:grid-cols-2">
        <form action={createRecurring} className="card3d space-y-3">
          <Back to={here} />
          <h2 className="h2">Haftalık program oluştur</h2>
          <p className="muted -mt-2">Seçtiğin günlerde, yazdığın saatlerde dersleri tek seferde açar. Var olan saatleri tekrar eklemez.</p>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Başlangıç</label><input type="date" name="from" defaultValue={today} className="input" required /></div>
            <div><label className="label">Bitiş</label><input type="date" name="to" defaultValue={addDays(today, 27)} className="input" required /></div>
          </div>
          <div>
            <label className="label">Günler</label>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <label key={d} className="cursor-pointer">
                  <input type="checkbox" name="days" value={i + 1} defaultChecked={i < 6} className="peer sr-only" />
                  <span className="block rounded-lg bg-linen px-3 py-2 text-sm font-semibold peer-checked:bg-ink peer-checked:text-white">{d}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Saatler (virgülle)</label>
            <input name="times" className="input" defaultValue="09:00, 10:00, 11:00, 18:00, 19:00, 20:00" required />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className="label">Süre (dk)</label><input type="number" name="duration" defaultValue={50} className="input" /></div>
            <div><label className="label">Kişi</label><input type="number" name="capacity" defaultValue={MAX_CAPACITY} min={1} max={MAX_CAPACITY} className="input" /></div>
            <div><label className="label">Ders adı</label><input name="title" defaultValue="Reformer" className="input" /></div>
          </div>
          <Submit>Programı oluştur</Submit>
        </form>

        <form action={createSlot} className="card3d space-y-3 self-start">
          <Back to={here} />
          <h2 className="h2">Tek ders ekle</h2>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Tarih</label><input type="date" name="date" defaultValue={today} className="input" required /></div>
            <div><label className="label">Saat</label><input type="time" name="time" defaultValue="10:00" className="input" required /></div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className="label">Süre</label><input type="number" name="duration" defaultValue={50} className="input" /></div>
            <div><label className="label">Kişi</label><input type="number" name="capacity" defaultValue={MAX_CAPACITY} min={1} max={MAX_CAPACITY} className="input" /></div>
            <div><label className="label">Ders adı</label><input name="title" defaultValue="Reformer" className="input" /></div>
          </div>
          <Submit className="btn-dark">Ekle</Submit>
        </form>
      </div>

      <div className="flex items-center justify-between">
        <Link href={`/admin/dersler?bas=${addDays(from, -14)}`} className="btn-ghost btn-sm">← Önceki 2 hafta</Link>
        <span className="text-sm font-semibold text-black/55">{from} → {addDays(to, -1)}</span>
        <Link href={`/admin/dersler?bas=${to}`} className="btn-ghost btn-sm">Sonraki 2 hafta →</Link>
      </div>

      {byDay.size === 0 && <div className="card3d muted text-center">Bu aralıkta ders yok. Yukarıdan program oluşturabilirsin.</div>}

      {[...byDay.entries()].map(([day, list]) => {
        const allOpen = list.every((s) => s.is_open);
        return (
          <section key={day} className="card3d">
            <div className="mb-2 flex items-center justify-between gap-2">
              <Link href={`/admin/seanslar?gun=${day}`} className="h2 capitalize hover:underline">{fmtDayLong(list[0].starts_at)}</Link>
              <form action={toggleDay}>
                <Back to={here} />
                <input type="hidden" name="day" value={day} />
                <input type="hidden" name="open" value={allOpen ? "0" : "1"} />
                <Submit className="btn-ghost btn-sm" confirm={allOpen ? "Bu günün TÜM dersleri kapatılsın mı?" : undefined}>
                  {allOpen ? "Tüm günü kapat" : "Tüm günü aç"}
                </Submit>
              </form>
            </div>
            <ul className="divide-y divide-black/5">
              {list.map((s) => {
                const n = (s.bookings ?? []).filter((b: any) => b.status === "booked").length;
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
                    <form action={toggleSlot}>
                      <Back to={here} />
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="open" value={s.is_open ? "0" : "1"} />
                      <Submit className={`btn btn-sm w-20 ${s.is_open ? "bg-sage/15 text-sage" : "bg-red-100 text-red-700"}`}>
                        {s.is_open ? "Açık" : "Kapalı"}
                      </Submit>
                    </form>
                    <details className="flex-1">
                      <summary className="cursor-pointer">
                        <span className="text-lg font-black">{istanbulTime(s.starts_at)}</span>
                        <span className="ml-2 text-sm text-black/55">{s.title} · {n}/{s.capacity} kişi</span>
                        {n > 0 && <span className="ml-2 text-xs text-black/45">({(s.bookings ?? []).filter((b: any) => b.status === "booked").map((b: any) => b.profiles?.full_name?.split(" ")[0]).join(", ")})</span>}
                      </summary>
                      <form action={updateSlot} className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-sand p-2 sm:grid-cols-6">
                        <Back to={here} />
                        <input type="hidden" name="id" value={s.id} />
                        <input type="date" name="date" defaultValue={day} className="input sm:col-span-2" />
                        <input type="time" name="time" defaultValue={istanbulTime(s.starts_at)} className="input" />
                        <input type="number" name="duration" defaultValue={s.duration_min} className="input" title="Süre (dk)" />
                        <input type="number" name="capacity" defaultValue={s.capacity} min={1} max={MAX_CAPACITY} className="input" title="Kişi" />
                        <input name="title" defaultValue={s.title} className="input" />
                        <Submit className="btn-dark btn-sm col-span-2 sm:col-span-6">Değişikliği kaydet</Submit>
                      </form>
                    </details>
                    <form action={deleteSlot}>
                      <Back to={here} />
                      <input type="hidden" name="id" value={s.id} />
                      <Submit className="btn-sm text-xs text-black/40 hover:text-red-600" confirm={n ? `Bu derste ${n} rezervasyon var. Yine de silinsin mi?` : "Ders silinsin mi?"}>Sil</Submit>
                    </form>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
