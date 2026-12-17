"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminAddBooking } from "@/app/admin/actions";
import { Submit } from "./ui";

type S = { id: string; label: string; booked: number; capacity: number; is_open: boolean };
type M = { id: string; full_name: string; makeups: number; credit: number | null };

export function AssignPanel({ day, slots, members, back, maxMakeups }: { day: string; slots: S[]; members: M[]; back: string; maxMakeups: number }) {
  const router = useRouter();
  const [makeup, setMakeup] = useState(false);
  const [member, setMember] = useState("");
  const sel = members.find((m) => m.id === member);
  const free = slots.filter((s) => s.booked < s.capacity);
  return (
    <form action={adminAddBooking} className="card3d reveal">
      <input type="hidden" name="_back" value={back} />
      <h2 className="h2 mb-4">Seansa Üye Ata</h2>
      <div className="grid gap-3 md:grid-cols-[1.3fr_1fr_1.3fr_auto_auto] md:items-end">
        <div>
          <label className="label">Üye</label>
          <select name="member_id" className="input" value={member} onChange={(e) => setMember(e.target.value)} required>
            <option value="" disabled>Üye seçin</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
                {m.credit !== null ? (m.credit <= 0 ? "  ⚠ paket bitti" : `  · ${m.credit} ders`) : ""}
                {m.makeups >= maxMakeups ? `  ⚠ telafi ${m.makeups}/${maxMakeups}` : m.makeups ? `  · telafi ${m.makeups}/${maxMakeups}` : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Tarih</label>
          <input type="date" className="input" value={day} onChange={(e) => e.target.value && router.push(`/admin/seanslar?gun=${e.target.value}`, { scroll: false })} />
        </div>
        <div>
          <label className="label">Saat</label>
          <select name="slot_id" className="input" defaultValue={free[0]?.id ?? ""} key={day} required>
            {slots.length === 0 && <option value="">Bu gün seans yok</option>}
            {slots.map((s) => (
              <option key={s.id} value={s.id} disabled={s.booked >= s.capacity}>
                {s.label} — {s.booked}/{s.capacity}{s.booked >= s.capacity ? " DOLU" : ""}{s.is_open ? "" : " (kapalı)"}
              </option>
            ))}
          </select>
        </div>
        <label className="flex cursor-pointer select-none items-center gap-2 pb-2.5">
          <input type="checkbox" name="makeup" checked={makeup} onChange={(e) => setMakeup(e.target.checked)} className="peer sr-only" />
          <span className="relative h-6 w-11 rounded-full bg-black/15 transition peer-checked:bg-clay after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
          <span className="text-sm font-semibold">Telafi dersi</span>
        </label>
        <Submit className="btn-sage press px-6 py-3">＋ Ata</Submit>
      </div>
      {sel && sel.credit !== null && sel.credit <= 0 && (
        <p className="warn-pulse mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          ⚠ {sel.full_name} için ders paketi bitti. Atayabilirsin ama önce Üyeler'den yeni paket eklemeyi unutma.
        </p>
      )}
      {makeup && sel && sel.makeups >= maxMakeups && (
        <p className="warn-pulse mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          ⚠ {sel.full_name} bu ay telafi hakkını doldurdu ({sel.makeups}/{maxMakeups}). Yine de atayabilirsin.
        </p>
      )}
    </form>
  );
}
