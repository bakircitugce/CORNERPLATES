"use client";

import { useFormStatus } from "react-dom";
import { useEffect, useState } from "react";

export function Logo({ small = false, light = false }: { small?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 64 64" className={small ? "h-7 w-7" : "h-10 w-10"} aria-hidden>
        <rect width="64" height="64" rx="14" fill={light ? "#FFFFFF" : "#1F1B2E"} />
        <path d="M44 20H26a6 6 0 0 0-6 6v18" fill="none" stroke={light ? "#1F1B2E" : "#FFF5F0"} strokeWidth="6" strokeLinecap="round" />
        <circle cx="43" cy="43" r="5" fill="#FF5A5F" />
      </svg>
      <div className="leading-none">
        <div className={`font-black tracking-[0.18em] ${small ? "text-sm" : "text-lg"} ${light ? "text-white" : ""}`}>CORNER</div>
        <div className={`text-[10px] font-semibold tracking-[0.3em] ${light ? "text-white/80" : "text-clay"}`}>PILATES</div>
      </div>
    </div>
  );
}

/** Gönderilirken "..." gösteren buton */
export function Submit({ children, className = "btn-primary", confirm: ask }: { children: React.ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (ask && !window.confirm(ask)) e.preventDefault();
      }}
    >
      {pending ? "…" : children}
    </button>
  );
}

/** ?ok= / ?err= mesajlarını gösterir, birkaç saniye sonra kaybolur */
export function Flash({ ok, err }: { ok?: string; err?: string }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    setShow(true);
    const t = setTimeout(() => setShow(false), 5000);
    return () => clearTimeout(t);
  }, [ok, err]);
  if (!show || (!ok && !err)) return null;
  return (
    <div
      className={`fixed inset-x-3 top-3 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-sm font-semibold shadow-lg ${
        err ? "bg-red-600 text-white" : "bg-sage text-white"
      }`}
      onClick={() => setShow(false)}
    >
      {err ?? ok}
    </div>
  );
}
