"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/admin", label: "Genel Bakış", icon: "📊" },
  { href: "/admin/seanslar", label: "Seanslar", icon: "✅" },
  { href: "/admin/dersler", label: "Ders Saatleri", icon: "🗓️" },
  { href: "/admin/uyeler", label: "Üyeler", icon: "👥" },
  { href: "/admin/kazanc", label: "Kazanç", icon: "🔒" },
];

export function NavTabs() {
  const path = usePathname();
  const active = (h: string) => (h === "/admin" ? path === "/admin" : path.startsWith(h));
  return (
    <>
      <nav className="hidden rounded-2xl bg-white/15 p-1 sm:flex">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${active(n.href) ? "bg-white text-ink shadow-[0_2px_0_rgba(0,0,0,.08),0_6px_14px_-6px_rgba(0,0,0,.3)] -translate-y-px" : "text-white/85 hover:text-white"}`}>
            {n.label}
          </Link>
        ))}
      </nav>
      <nav className="fixed inset-x-2 bottom-2 z-30 grid grid-cols-5 rounded-2xl bg-white/95 p-1 shadow-[0_10px_30px_-10px_rgba(0,0,0,.35)] ring-1 ring-black/5 backdrop-blur sm:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href}
            className={`flex flex-col items-center rounded-xl py-1.5 text-[10px] font-semibold transition ${active(n.href) ? "bg-clay text-white shadow-[0_3px_0_#C2363C]" : "text-black/60"}`}>
            <span className="text-base">{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
