import Link from "next/link";
import { headers } from "next/headers";
import { addMeasurement, createShareLink, deleteMeasurement, saveBodyInfo } from "@/app/admin/actions";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, istanbulDate, normalizePhone } from "@/lib/utils";
import { Back } from "./Back";
import { CM_KEYS, MEASURE_FIELDS } from "./fields";
import { Submit } from "./ui";

/** Ekran görüntüsündeki "Ölçüm Çizelgesi" — admin için */
export async function MeasureSheet({ memberId, back }: { memberId: string; back: string }) {
  const supabase = await createClient();
  const [pRes, mRes, sRes] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, start_date, height_cm").eq("id", memberId).single(),
    supabase.from("measurements").select("*").eq("member_id", memberId).order("measured_at"),
    supabase.from("progress_shares").select("token").eq("member_id", memberId).order("created_at", { ascending: false }).limit(1),
  ]);
  const p = pRes.data as any;
  if (!p) return <p className="muted">Üye bulunamadı.</p>;
  const meas = (mRes.data ?? []) as any[];
  const token = sRes.data?.[0]?.token as string | undefined;

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const shareUrl = token ? `${origin}/gelisim/${token}` : null;
  const first = meas[0], last = meas[meas.length - 1];
  const totalCm = meas.length > 1
    ? CM_KEYS.reduce((a, k) => (first[k] != null && last[k] != null ? a + (Number(last[k]) - Number(first[k])) : a), 0)
    : 0;
  const kg = meas.length > 1 && first.weight_kg != null && last.weight_kg != null ? Number(last.weight_kg) - Number(first.weight_kg) : null;
  const firstName = p.full_name.split(" ")[0];
  const waText = shareUrl
    ? `Merhaba ${firstName} 🌿\n\nCORNER Pilates'teki gelişimini 3 boyutlu olarak hazırladık${totalCm < 0 ? ` — toplam *${Math.abs(totalCm).toFixed(1)} cm* inceldin! 🎉` : "!"}\n\nBuradan izleyebilirsin 👇\n${shareUrl}`
    : "";
  const phone = normalizePhone(p.phone);

  return (
    <div className="space-y-6">
      {/* Başlama tarihi + boy */}
      <form action={saveBodyInfo} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Back to={back} />
        <input type="hidden" name="id" value={p.id} />
        <div><label className="label">Başlama Tarihi</label><input type="date" name="start_date" defaultValue={p.start_date ?? ""} className="input" /></div>
        <div><label className="label">Boy (cm)</label><input name="height_cm" inputMode="decimal" defaultValue={p.height_cm ?? ""} placeholder="Örn. 165" className="input" /></div>
        <Submit className="btn-ghost press">Bilgileri Kaydet</Submit>
      </form>

      <hr className="border-black/10" />

      {/* Yeni ölçüm */}
      <form action={addMeasurement} className="space-y-3">
        <Back to={back} />
        <input type="hidden" name="member_id" value={p.id} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div><label className="label">Ölçüm Tarihi</label><input type="date" name="measured_at" defaultValue={istanbulDate()} className="input" /></div>
          {MEASURE_FIELDS.map((f) => (
            <div key={f.key}>
              <label className="label">{f.label} ({f.unit})</label>
              <input name={f.key} inputMode="decimal" placeholder={last?.[f.key] != null ? String(last[f.key]) : "0"} className="input" />
            </div>
          ))}
        </div>
        <Submit className="btn-sage press px-6 py-3">＋ Ölçüm Ekle</Submit>
      </form>

      {/* Geçmiş */}
      {meas.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-black/10 p-10 text-center">
          <div className="text-lg font-bold">Henüz ölçüm kaydı yok</div>
          <div className="muted">İlk tarihli ölçümü yukarıdaki alandan ekleyin.</div>
        </div>
      ) : (
        <>
          {meas.length > 1 && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="card3d reveal text-center">
                <div className="label">Toplam ölçü değişimi</div>
                <div className={`text-4xl font-black ${totalCm < 0 ? "text-sage" : "text-clay"}`}>{totalCm > 0 ? "+" : ""}{totalCm.toFixed(1)} cm</div>
              </div>
              <div className="card3d reveal text-center" style={{ ["--i" as any]: 1 }}>
                <div className="label">Kilo değişimi</div>
                <div className={`text-4xl font-black ${kg != null && kg < 0 ? "text-sage" : "text-clay"}`}>{kg == null ? "—" : `${kg > 0 ? "+" : ""}${kg.toFixed(1)} kg`}</div>
              </div>
              <div className="card3d reveal text-center" style={{ ["--i" as any]: 2 }}>
                <div className="label">Süre</div>
                <div className="text-4xl font-black">{Math.round((new Date(last.measured_at).getTime() - new Date(first.measured_at).getTime()) / 864e5)} gün</div>
              </div>
            </div>
          )}
          <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5">
            <table className="tbl">
              <thead><tr><th className="pl-4">Tarih</th>{MEASURE_FIELDS.map((f) => <th key={f.key}>{f.label}</th>)}<th></th></tr></thead>
              <tbody>
                {[...meas].reverse().map((x, i, arr) => {
                  const prev = arr[i + 1];
                  return (
                    <tr key={x.id}>
                      <td className="whitespace-nowrap pl-4 font-semibold">{fmtDate(x.measured_at)}</td>
                      {MEASURE_FIELDS.map((f) => {
                        const d = prev && x[f.key] != null && prev[f.key] != null ? Number(x[f.key]) - Number(prev[f.key]) : null;
                        return (
                          <td key={f.key} className="whitespace-nowrap">
                            {x[f.key] ?? "—"}
                            {d != null && d !== 0 && (
                              <span className={`ml-1 text-[11px] font-bold ${d < 0 ? "text-sage" : "text-clay"}`}>{d < 0 ? "▼" : "▲"}{Math.abs(d).toFixed(1)}</span>
                            )}
                          </td>
                        );
                      })}
                      <td>
                        <form action={deleteMeasurement}><Back to={back} /><input type="hidden" name="id" value={x.id} />
                          <Submit className="px-2 text-red-500/70 hover:text-red-600" confirm="Bu ölçüm silinsin mi?">🗑</Submit>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 3D gelişim raporu */}
      <div className="relative overflow-hidden rounded-3xl bg-ink p-5 text-white sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-clay/40 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xl font-bold">🎬 3D Gelişim Raporu</div>
            <p className="text-sm text-white/65">
              {meas.length < 2 ? "Rapor için en az 2 ölçüm gerekli." : "Önce → şimdi animasyonlu 3D vücut, nereden kaç cm inceldiği. Üyeye WhatsApp ile gönder."}
            </p>
          </div>
          {meas.length >= 2 && (
            <div className="flex flex-wrap gap-2">
              {shareUrl ? (
                <>
                  <a href={shareUrl} target="_blank" className="btn press bg-white text-ink">👁 Önizle</a>
                  <a href={`https://wa.me/${phone.length === 10 ? "90" + phone : ""}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noreferrer" className="btn press bg-[#25D366] text-white">
                    WhatsApp ile {firstName}’a gönder
                  </a>
                  <form action={createShareLink}><Back to={back} /><input type="hidden" name="member_id" value={p.id} />
                    <Submit className="btn press bg-white/10 text-white" confirm="Yeni link oluşturulsun mu? (Eski link de çalışmaya devam eder)">↻ Yeni link</Submit>
                  </form>
                </>
              ) : (
                <form action={createShareLink}><Back to={back} /><input type="hidden" name="member_id" value={p.id} />
                  <Submit className="btn-primary press">✨ Rapor linki oluştur</Submit>
                </form>
              )}
            </div>
          )}
        </div>
        {shareUrl && <div className="relative mt-3 truncate rounded-xl bg-white/10 px-3 py-2 font-mono text-xs text-white/70">{shareUrl}</div>}
      </div>
      <div className="text-right">
        <Link href={`/admin/uyeler/${p.id}`} className="text-sm font-semibold text-clay">Üye detayına git →</Link>
      </div>
    </div>
  );
}
