"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { CredentialCard } from "@/components/Credentials";
import { importData, type ImportResult } from "../actions";

type Kind = "members" | "measurements" | "payments";

const KINDS: { k: Kind; t: string; d: string; cols: string[]; sample: (string | number)[][] }[] = [
  {
    k: "members", t: "1) Üyeler", d: "Önce üyeleri aktarın. Şifreler otomatik oluşur. Telefon zaten kayıtlıysa bilgileri güncellenir.",
    cols: ["Ad Soyad", "Telefon", "Ders Sayısı", "Aylık Ücret", "Notlar"],
    sample: [["Ayşe Yılmaz", "0532 111 22 33", 8, 4500, "Bel fıtığı var"]],
  },
  {
    k: "measurements", t: "2) Vücut ölçüleri", d: "Üye telefon (yoksa ad soyad) ile eşleştirilir. Her satır bir ölçüm tarihi.",
    cols: ["Telefon", "Ad Soyad", "Tarih", "Kilo", "Göğüs", "Bel", "Kalça", "Basen", "Sağ Bacak", "Sol Bacak", "Sağ Kol", "Sol Kol", "Not"],
    sample: [["0532 111 22 33", "Ayşe Yılmaz", "15.09.2026", 68.5, 92, 74, 101, 104, 56, 55.5, 29, 28.5, "Başlangıç"]],
  },
  {
    k: "payments", t: "3) Ödemeler", d: "Dönem boşsa ödeme tarihinin ayı kullanılır (örn. 2026-11).",
    cols: ["Telefon", "Ad Soyad", "Tarih", "Tutar", "Dönem", "Yöntem", "Not"],
    sample: [["0532 111 22 33", "Ayşe Yılmaz", "01.11.2026", 4500, "2026-11", "Nakit", "8 ders paketi"]],
  },
];

export function ImportClient() {
  const [kind, setKind] = useState<Kind>("members");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const cur = KINDS.find((x) => x.k === kind)!;

  async function onFile(f: File | undefined) {
    setResult(null);
    if (!f) return;
    setFileName(f.name);
    const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { raw: false, dateNF: "yyyy-mm-dd", defval: "" });
    setRows(data.filter((r) => Object.values(r).some((v) => String(v).trim() !== "")));
  }

  function template() {
    const ws = XLSX.utils.aoa_to_sheet([cur.cols, ...cur.sample]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sayfa1");
    XLSX.writeFile(wb, `corner-sablon-${kind}.xlsx`);
  }

  async function run() {
    setBusy(true);
    try {
      setResult(await importData(kind, rows));
    } catch (e: any) {
      setResult({ ok: 0, errors: [e?.message ?? "Hata"] });
    }
    setBusy(false);
  }

  const headers = rows[0] ? Object.keys(rows[0]) : [];
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-3">
        {KINDS.map((x) => (
          <button key={x.k} onClick={() => { setKind(x.k); setRows([]); setResult(null); setFileName(""); }}
            className={`card text-left transition ${kind === x.k ? "ring-2 ring-clay" : ""}`}>
            <div className="font-bold">{x.t}</div>
            <div className="text-xs text-black/55">{x.d}</div>
          </button>
        ))}
      </div>

      <div className="card space-y-3">
        <p className="text-sm">
          Excel (.xlsx, .xls) veya CSV dosyası yükleyin. İlk satır başlık olmalı. Beklenen sütunlar:{" "}
          <b>{cur.cols.join(", ")}</b>. Başlıklar birebir aynı olmak zorunda değil (ör. “Tel”, “GSM”, “Ağırlık” de tanınır).
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={template} className="btn-ghost">📄 Örnek şablonu indir</button>
          <label className="btn-dark">
            📂 Dosya seç
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {fileName && <span className="self-center text-sm text-black/55">{fileName} · {rows.length} satır</span>}
        </div>

        {rows.length > 0 && (
          <>
            <div className="max-h-80 overflow-auto rounded-xl ring-1 ring-black/5">
              <table className="tbl">
                <thead className="sticky top-0 bg-white"><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {rows.slice(0, 20).map((r, i) => <tr key={i}>{headers.map((h) => <td key={h}>{String(r[h] ?? "")}</td>)}</tr>)}
                </tbody>
              </table>
            </div>
            {rows.length > 20 && <p className="text-xs text-black/45">İlk 20 satır gösteriliyor.</p>}
            <button onClick={run} disabled={busy} className="btn-primary">
              {busy ? "Aktarılıyor… (üye sayısına göre 1-2 dk sürebilir)" : `${rows.length} satırı içe aktar`}
            </button>
          </>
        )}

        {result && (
          <div className={`rounded-xl p-3 text-sm ${result.errors.length ? "bg-amber-50" : "bg-sage/10"}`}>
            <div className="font-bold">✓ {result.ok} kayıt aktarıldı</div>
            {!!result.creds?.length && (
              <div className="mt-3 space-y-2">
                <div className="font-semibold">Yeni üyelerin şifreleri otomatik oluşturuldu — WhatsApp’la gönderin (bir daha gösterilmez):</div>
                <div className="grid gap-2 md:grid-cols-2">
                  {result.creds.map((c) => <CredentialCard key={c.phone} compact {...c} />)}
                </div>
              </div>
            )}
            {result.errors.length > 0 && (
              <>
                <div className="mt-1 font-semibold text-amber-900">{result.errors.length} satır atlandı:</div>
                <ul className="mt-1 list-disc pl-5 text-amber-900">{result.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
