"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { createMemberAuto, regeneratePassword, type Cred } from "@/app/admin/actions";
import { Submit } from "./ui";

const pretty = (p: string) => (p.length === 10 ? `0${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6, 8)} ${p.slice(8)}` : p);

/** Giriş bilgileri kartı: şifre + kopyala + WhatsApp ile gönder */
export function CredentialCard({ name, phone, password, compact = false }: { name: string; phone: string; password: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const first = name.split(" ")[0];
  const msg = `Merhaba ${first} 🌿\n\nCORNER Pilates üye girişin hazır:\n\n🔗 ${origin}\n📱 Telefon: ${pretty(phone)}\n🔑 Şifre: ${password}\n\nGirişten sonra derslerine rezervasyon yapabilir, devamsızlığını ve gelişimini takip edebilirsin. Şifreni uygulamadan değiştirebilirsin.\n\n— CORNER Pilates`;
  const wa = `https://wa.me/${phone.length === 10 ? "90" + phone : ""}?text=${encodeURIComponent(msg)}`;
  return (
    <div className={`rounded-2xl bg-sand ${compact ? "p-3" : "p-4"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-bold">{name}</div>
          <div className="text-sm text-black/55">📱 {pretty(phone)}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-black/45">Şifre</div>
          <div className={`font-mono font-black tracking-[0.2em] ${compact ? "text-xl" : "text-3xl"}`}>{password}</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={wa} target="_blank" rel="noreferrer" className="btn press bg-[#25D366] text-white">WhatsApp’la gönder</a>
        <button type="button" className="btn-dark press" onClick={async () => { await navigator.clipboard.writeText(msg); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          {copied ? "✓ Kopyalandı" : "Mesajı kopyala"}
        </button>
      </div>
    </div>
  );
}

/** Yeni üye formu (şifre otomatik) */
export function NewMemberForm({ fin, closeHref }: { fin: boolean; closeHref: string }) {
  const [state, action] = useActionState<Cred | null, FormData>(createMemberAuto, null);
  if (state?.ok) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-sage/15 p-3 text-center font-semibold text-sage">✓ Üye oluşturuldu, şifresi otomatik tanımlandı</div>
        <CredentialCard name={state.name} phone={state.phone} password={state.password} />
        <p className="text-center text-xs text-black/50">Bu şifre bir daha gösterilmez. Şimdi gönderin ya da not alın, unutulursa “🔑 Yeni şifre” ile yenisi oluşturulabilir.</p>
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/admin/uyeler/${state.id}`} className="btn-ghost press">Üye detayına git</Link>
          <Link href={closeHref} className="btn-primary press">Tamam</Link>
        </div>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3">
      {state && !state.ok && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{state.error}</div>}
      <div><label className="label">Ad soyad</label><input name="full_name" className="input" required autoFocus /></div>
      <div><label className="label">Telefon</label><input name="phone" className="input" inputMode="tel" placeholder="05xx xxx xx xx" required /></div>
      <div><label className="label">Ders paketi (kaç ders aldı?)</label><input name="lessons" className="input" inputMode="numeric" defaultValue="8" placeholder="örn. 8" /></div>
      <div>
        <label className="label">Şifre</label>
        <input name="password" className="input" placeholder="Boş bırak → otomatik 6 haneli şifre" />
      </div>
      {fin ? (
        <div><label className="label">Aylık ücret (₺) 🔒</label><input name="monthly_fee" className="input" inputMode="decimal" /></div>
      ) : (
        <p className="rounded-xl bg-sand px-3 py-2 text-xs text-black/55">🔒 Ücret bilgisi için Kazanç kilidini açın (sonra üye detayından da girebilirsin).</p>
      )}
      <Submit className="btn-dark press w-full py-3">Üyeyi ekle ve şifre oluştur</Submit>
    </form>
  );
}

/** Üyeye yeni şifre oluşturma butonu + sonuç penceresi */
export function ResetPwButton({ memberId, name, className, label = "🔑" }: { memberId: string; name: string; className?: string; label?: string }) {
  const [res, setRes] = useState<Cred | null>(null);
  const [pending, start] = useTransition();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <>
      <button
        type="button"
        title="Yeni şifre oluştur"
        disabled={pending}
        className={className ?? "grid h-9 w-9 place-items-center rounded-xl bg-sand transition hover:-translate-y-0.5 hover:bg-linen"}
        onClick={() => {
          if (!window.confirm(`${name} için yeni şifre oluşturulsun mu? Eski şifresi artık çalışmaz.`)) return;
          start(async () => setRes(await regeneratePassword(memberId)));
        }}
      >
        {pending ? "…" : label}
      </button>
      {res && mounted &&
        createPortal(
          <div className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setRes(null)}>
            <div className="modal-panel w-full space-y-4 rounded-t-3xl bg-[#faf7f0] p-5 shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-7" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between">
                <h3 className="text-xl font-bold">Yeni şifre oluşturuldu</h3>
                <button className="text-xl text-black/45" onClick={() => setRes(null)}>✕</button>
              </div>
              {res.ok ? (
                <>
                  <CredentialCard name={res.name} phone={res.phone} password={res.password} />
                  <p className="text-center text-xs text-black/50">Bu şifre bir daha gösterilmez, şimdi üyeye gönderin.</p>
                </>
              ) : (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{res.error}</div>
              )}
              <button className="btn-primary press w-full" onClick={() => setRes(null)}>Tamam</button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
