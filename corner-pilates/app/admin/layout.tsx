import Link from "next/link";
import { logout } from "@/app/giris/actions";
import { NavTabs } from "@/components/NavTabs";
import { Logo } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-dvh pb-24 sm:pb-6">
      <header className="hero-band sticky top-0 z-30 shadow-[0_10px_30px_-16px_rgba(255,90,95,.7)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-3">
            <Logo small light />
            <span className="hidden text-xs font-semibold text-white/75 md:inline">Yönetim Paneli</span>
          </Link>
          <NavTabs />
          <form action={logout}><button className="btn btn-sm press bg-white/20 text-white hover:bg-white/30">Çıkış</button></form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
