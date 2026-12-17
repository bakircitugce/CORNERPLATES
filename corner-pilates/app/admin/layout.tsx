import Link from "next/link";
import { logout } from "@/app/giris/actions";
import { NavTabs } from "@/components/NavTabs";
import { Logo } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-dvh pb-24 sm:pb-6">
      <header className="sticky top-0 z-30 border-b border-black/5 bg-sand/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-3">
            <Logo small />
            <span className="hidden text-xs font-semibold text-black/45 md:inline">Yönetim Paneli</span>
          </Link>
          <NavTabs />
          <form action={logout}><button className="btn-ghost btn-sm press">Çıkış</button></form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
