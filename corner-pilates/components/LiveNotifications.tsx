"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type N = { id: string; title: string; body: string; created_at: string; target_member_id: string | null };

/** Üye ekranındaki bildirim kutusu: "Şu saat boş" mesajları anında (sayfa yenilemeden) düşer */
export function LiveNotifications({ initial, userId }: { initial: N[]; userId: string }) {
  const [items, setItems] = useState<N[]>(initial);
  const [toast, setToast] = useState<N | null>(null);
  const [perm, setPerm] = useState<string>("default");
  const router = useRouter();

  useEffect(() => {
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
    const supabase = createClient();
    const ch = supabase
      .channel("notifications")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (payload) => {
        const n = payload.new as N;
        if (n.target_member_id && n.target_member_id !== userId) return;
        setItems((prev) => [n, ...prev].slice(0, 10));
        setToast(n);
        router.refresh(); // ders listesindeki boş yer sayısını güncelle
        setTimeout(() => setToast(null), 8000);
        try {
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification(n.title, { body: n.body, icon: "/icon.svg" });
          }
        } catch {}
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId, router]);

  return (
    <div className="card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="h2">🔔 Bildirimler</h2>
        {perm === "default" && (
          <button className="btn-ghost btn-sm" onClick={() => Notification.requestPermission().then(setPerm)}>
            Bildirimlere izin ver
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="muted">Şimdilik yeni bildirim yok.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id} className="rounded-xl bg-sand px-3 py-2">
              <div className="text-sm font-bold">{n.title}</div>
              <div className="text-sm text-black/70">{n.body}</div>
              <div className="mt-0.5 text-[11px] text-black/40">
                {new Date(n.created_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" })}
              </div>
            </li>
          ))}
        </ul>
      )}
      {toast && (
        <a
          href="#dersler"
          className="fixed inset-x-3 bottom-4 z-50 mx-auto block max-w-md rounded-2xl bg-ink p-4 text-white shadow-2xl"
          onClick={() => setToast(null)}
        >
          <div className="font-bold">{toast.title}</div>
          <div className="text-sm text-white/80">{toast.body}</div>
        </a>
      )}
    </div>
  );
}
