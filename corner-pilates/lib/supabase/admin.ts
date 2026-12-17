// SADECE SUNUCUDA KULLANIN. Service role anahtarı tüm güvenlik kurallarını atlar.
// Yalnızca requireAdmin() kontrolünden SONRA, üye hesabı açmak/şifre sıfırlamak için kullanılır.
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY tanımlı değil (Vercel > Settings > Environment Variables)");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
