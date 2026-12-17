"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { sendAnnouncement } from "@/app/admin/actions";
import { Submit } from "./ui";

/** Boş yer için hazır WhatsApp mesajı */
export function GapMessage({ dayLabel, time, free, title, back }: { dayLabel: string; time: string; free: number; title: string; back: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [text, setText] = useState(
    `Merhaba 🌿\n\nCORNER Pilates'te *${dayLabel}* günü saat *${time}* ${title} dersimizde *${free} kişilik* boş yer var.\n\nGelmek isteyen var mı? İlk yazan alır 💪\n\n— CORNER Pilates`,
  );
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost press w-full">
        💬 Boşluk Mesajı Oluştur
      </button>
      {open && mounted && createPortal(
        <div className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="modal-panel w-full rounded-t-3xl bg-[#faf7f0] p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold">Boşluk mesajı</h3>
                <p className="muted">{dayLabel} · {time} · {free} boş yer</p>
              </div>
              <button className="text-xl text-black/45" onClick={() => setOpen(false)}>✕</button>
            </div>
            {/* WhatsApp balonu önizleme */}
            <div className="mt-4 rounded-2xl bg-[#e7ddd0] p-3">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9}
                className="w-full resize-none rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-3 text-[15px] leading-snug shadow-[0_2px_0_rgba(0,0,0,.08)] outline-none" />
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"
                className="btn press bg-[#25D366] text-white hover:brightness-105">WhatsApp’ta Gönder</a>
              <button type="button" className="btn-dark press" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>
                {copied ? "✓ Kopyalandı" : "Metni Kopyala"}
              </button>
            </div>
            <form action={sendAnnouncement} className="mt-2">
              <input type="hidden" name="_back" value={back} />
              <input type="hidden" name="title" value={`${time} dersinde boş yer var!`} />
              <input type="hidden" name="body" value={text.replace(/\*/g, "")} />
              <Submit className="btn-ghost w-full">🔔 Uygulamadaki üyelere de bildirim gönder</Submit>
            </form>
            <p className="mt-2 text-center text-xs text-black/45">WhatsApp açılınca grubu veya kişileri seçip gönder.</p>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
