// Kazanç & fiyat ekranları için ikinci şifre (varsayılan 2331).
// Şifre sunucuda kontrol edilir, doğruysa 30 dk geçerli imzalı bir çerez yazılır.
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

const COOKIE = "corner_fin";
const TTL_MS = 30 * 60 * 1000;
const secret = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.FINANCE_PIN || "corner";
export const financePin = () => process.env.FINANCE_PIN || "2331";

const sign = (exp: number) => createHmac("sha256", secret()).update(`fin:${exp}`).digest("hex");

export async function isFinanceUnlocked() {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(Number(exp)));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setFinanceCookie() {
  const exp = Date.now() + TTL_MS;
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TTL_MS / 1000 });
}
export async function clearFinanceCookie() {
  (await cookies()).delete(COOKIE);
}
