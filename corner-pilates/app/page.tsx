import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export default async function Home() {
  const { user, profile } = await getSession();
  if (!user) redirect("/giris");
  redirect(profile?.role === "admin" ? "/admin" : "/uye");
}
