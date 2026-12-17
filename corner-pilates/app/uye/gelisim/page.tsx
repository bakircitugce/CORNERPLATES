import Link from "next/link";
import { ProgressReport } from "@/components/ProgressReport";
import { requireMember } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MyProgress() {
  const { supabase, user, profile } = await requireMember();
  const { data: meas } = await supabase.from("measurements").select("*").eq("member_id", user.id).order("measured_at");
  if (!meas || meas.length < 2)
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div><p className="muted mb-3">3D gelişim raporu için en az 2 ölçüm gerekli.</p><Link href="/uye" className="btn-primary">Geri dön</Link></div>
      </main>
    );
  return (
    <>
      <Link href="/uye" className="fixed left-3 top-3 z-40 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">← Geri</Link>
      <ProgressReport name={profile.full_name} height={profile.height_cm ?? null} startDate={profile.start_date ?? null} measurements={meas} />
    </>
  );
}
