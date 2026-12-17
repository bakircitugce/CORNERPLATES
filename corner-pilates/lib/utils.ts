// ---- Stüdyo ayarları (ihtiyaca göre değiştirin) ----
export const STUDIO_NAME = "CORNER Pilates";
export const MAX_ABSENCES = 2; // ayda izin verilen devamsızlık
export const MAX_CAPACITY = 4; // ders başına max kişi
export const MAX_MAKEUPS = 2; // ayda telafi hakkı (2'ye ulaşınca uyarı)
export const CANCEL_HOURS = 12; // üye derse kaç saat kala iptal edebilir (SQL ile aynı olmalı)
export const TZ = "Europe/Istanbul";
// Üyeler telefon numarasıyla giriş yapar; arka planda bu sahte e-postaya çevrilir.
export const PHONE_DOMAIN = "uye.cornerpilates.app";

export function normalizePhone(input: string | null | undefined): string {
  let d = String(input ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("90")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}
export const phoneToEmail = (p: string) => `${normalizePhone(p)}@${PHONE_DOMAIN}`;
export const loginToEmail = (id: string) =>
  id.includes("@") ? id.trim().toLowerCase() : phoneToEmail(id);
export const prettyPhone = (p?: string | null) => {
  const d = normalizePhone(p);
  return d.length === 10 ? `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}` : p ?? "";
};

// ---- Tarih yardımcıları (Türkiye sabit UTC+3) ----
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("tr-TR", { timeZone: TZ, ...o });
export const fmtTime = (iso: string) => fmt({ hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const fmtDate = (iso: string) => fmt({ day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
export const fmtDayLong = (iso: string) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
export const fmtDateTime = (iso: string) =>
  fmt({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** İstanbul saatine göre YYYY-MM-DD */
export const istanbulDate = (d: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
export const istanbulTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const toIso = (date: string, time: string) => `${date}T${time.length === 5 ? time : time.padStart(5, "0")}:00+03:00`;

export function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
/** 1 = Pazartesi ... 7 = Pazar */
export function weekday(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 ? 7 : w;
}
export const monthKey = (d: Date = new Date()) => istanbulDate(d).slice(0, 7);
export function monthRange(key: string) {
  const [y, m] = key.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { start: `${key}-01T00:00:00+03:00`, end: `${next}-01T00:00:00+03:00` };
}
export const dayRange = (date: string) => ({ start: `${date}T00:00:00+03:00`, end: `${addDays(date, 1)}T00:00:00+03:00` });
export const monthLabel = (key: string) =>
  new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-15T00:00:00Z`));

export const tl = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(Number(n ?? 0));

// ---- İçe aktarma: sayı/tarih/başlık ayrıştırma ----
export function parseNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isFinite(v) ? v : null;
  let s = String(v).replace(/[^\d,.\-]/g, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else if (s.includes(",")) s = s.replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return isFinite(n) ? n : null;
}

export function parseDate(v: unknown): string | null {
  if (!v) return null;
  if (v instanceof Date && !isNaN(v.getTime())) return istanbulDate(v);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

export const normKey = (s: string) =>
  s
    .toString()
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
