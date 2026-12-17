import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProgressReport } from "@/components/ProgressReport";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gelişim Raporu · CORNER Pilates", robots: { index: false, follow: false } };

// Üyeye WhatsApp ile gönderilen herkese açık (gizli linkli) 3D gelişim raporu
export default async function SharedReport({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-z0-9]{20,64}$/.test(token)) notFound();
  const db = createAdminClient();
  const { data: share } = await db.from("progress_shares").select("member_id").eq("token", token).single();
  if (!share) notFound();
  const [{ data: p }, { data: meas }] = await Promise.all([
    db.from("profiles").select("full_name, height_cm, start_date").eq("id", share.member_id).single(),
    db.from("measurements").select("*").eq("member_id", share.member_id).order("measured_at"),
  ]);
  if (!p || !meas || meas.length < 2) notFound();
  return <ProgressReport name={p.full_name} height={p.height_cm} startDate={p.start_date} measurements={meas} />;
}
