"use client";

import { useRef, useState } from "react";
import { unlockFinance } from "@/app/admin/actions";

export function PinPad({ back }: { back: string }) {
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const press = (d: string) => {
    if (pin.length >= 4) return;
    const p = pin + d;
    setPin(p);
    if (p.length === 4) setTimeout(() => form.current?.requestSubmit(), 180);
  };
  return (
    <form ref={form} action={unlockFinance} className="mx-auto max-w-xs text-center">
      <input type="hidden" name="_back" value={back} />
      <input type="hidden" name="pin" value={pin} />
      <div className="floaty mx-auto mb-4 grid h-20 w-20 place-items-center rounded-3xl bg-ink text-4xl text-white shadow-[0_8px_0_#000,0_20px_40px_-10px_rgba(0,0,0,.5)]">🔒</div>
      <h1 className="text-2xl font-black">Kazanç & Fiyatlar</h1>
      <p className="muted mb-5">Ek şifreyi girin</p>
      <div className={`mb-6 flex justify-center gap-3 ${shake ? "animate-pulse" : ""}`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-4 w-4 rounded-full transition-all duration-200 ${i < pin.length ? "scale-110 bg-clay shadow-[0_3px_0_#E5484D]" : "bg-black/10"}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) =>
          k === "" ? <span key={i} /> : (
            <button key={i} type="button"
              onClick={() => (k === "⌫" ? (setPin(pin.slice(0, -1)), setShake(false)) : press(k))}
              className="h-16 rounded-2xl bg-white text-2xl font-bold shadow-[0_5px_0_#F3C9BE,0_12px_20px_-10px_rgba(0,0,0,.3)] ring-1 ring-black/5 transition active:translate-y-[4px] active:shadow-[0_1px_0_#F3C9BE]">
              {k}
            </button>
          ),
        )}
      </div>
    </form>
  );
}
