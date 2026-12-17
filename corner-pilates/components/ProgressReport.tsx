"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { CM_KEYS, MEASURE_FIELDS } from "./fields";
import { CountUp } from "./fx";
import { MiniChart } from "./MiniChart";
import type { Body } from "./Body3D";

const Body3D = dynamic(() => import("./Body3D").then((m) => m.Body3D), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-white/50">3D model yükleniyor…</div>,
});

type M = Record<string, any>;
const toBody = (m: M): Body => ({
  chest: m.chest_cm, waist: m.waist_cm, hip: m.hip_cm, basen: m.basen_cm,
  armR: m.arm_r_cm, armL: m.arm_l_cm, thighR: m.thigh_r_cm, thighL: m.thigh_l_cm,
});
const fmtD = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
const n = (v: unknown) => (v == null || v === "" ? null : Number(v));

export function ProgressReport({ name, height, startDate, measurements }: { name: string; height?: number | null; startDate?: string | null; measurements: M[] }) {
  const first = measurements[0], last = measurements[measurements.length - 1];
  const tRef = useRef(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const before = useMemo(() => toBody(first), [first]);
  const after = useMemo(() => toBody(last), [last]);

  const animateTo = (target: number, ms = 2600) => {
    setPlaying(true);
    const from = tRef.current, t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      tRef.current = from + (target - from) * e;
      setT(tRef.current);
      if (p < 1) requestAnimationFrame(step);
      else setPlaying(false);
    };
    requestAnimationFrame(step);
  };
  useEffect(() => {
    const id = setTimeout(() => animateTo(1), 900); // açılışta otomatik oynat
    return () => clearTimeout(id);
  }, []);

  const rows = MEASURE_FIELDS.map((f) => {
    const a = n(first[f.key]), b = n(last[f.key]);
    return { ...f, a, b, d: a != null && b != null ? +(b - a).toFixed(1) : null };
  }).filter((r) => r.d != null);
  const totalCm = rows.filter((r) => (CM_KEYS as readonly string[]).includes(r.key)).reduce((s, r) => s + (r.d ?? 0), 0);
  const kg = rows.find((r) => r.key === "weight_kg")?.d ?? null;
  const days = Math.round((new Date(last.measured_at).getTime() - new Date(first.measured_at).getTime()) / 864e5);
  const best = [...rows].filter((r) => r.unit === "cm" && (r.d ?? 0) < 0).sort((x, y) => (x.d ?? 0) - (y.d ?? 0))[0];
  const firstName = name.split(" ")[0];

  return (
    <div className="min-h-dvh bg-[#14120f] text-white">
      {/* HERO + 3D */}
      <section className="relative mx-auto max-w-6xl px-4 pt-6 pb-4 sm:pt-10">
        <div className="pointer-events-none absolute -top-20 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-clay/30 blur-[120px]" />
        <div className="relative flex items-center justify-between">
          <div className="leading-none">
            <div className="text-sm font-black tracking-[0.25em]">CORNER</div>
            <div className="text-[10px] font-semibold tracking-[0.35em] text-clay">PILATES</div>
          </div>
          <div className="text-right text-xs text-white/50">{fmtD(first.measured_at)} → {fmtD(last.measured_at)}</div>
        </div>
        <h1 className="reveal relative mt-6 text-4xl font-black tracking-tight sm:text-6xl">
          {firstName}’ın <span className="bg-gradient-to-r from-[#e7a07e] to-clay bg-clip-text text-transparent">dönüşümü</span>
        </h1>
        <p className="reveal relative mt-2 max-w-xl text-white/60" style={{ ["--i" as any]: 1 }}>
          {days} günde{totalCm < 0 ? <> toplam <b className="text-white">{Math.abs(totalCm).toFixed(1).replace(".", ",")} cm</b> inceldin</> : " gelişimin"}
          {kg != null && kg < 0 && <> ve <b className="text-white">{Math.abs(kg).toFixed(1).replace(".", ",")} kg</b> verdin</>}. 👏
        </p>

        <div className="relative mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="reveal relative h-[460px] overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#2b2621] to-[#191612] ring-1 ring-white/10 sm:h-[560px]" style={{ ["--i" as any]: 2 }}>
            <Body3D before={before} after={after} tRef={tRef} height={height ?? 165} className="h-full w-full" />
            <div className="absolute left-4 top-4 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur">
              {t < 0.02 ? "ÖNCE" : t > 0.98 ? "ŞİMDİ" : "Dönüşüyor…"} · {fmtD(t < 0.5 ? first.measured_at : last.measured_at)}
            </div>
            <div className="absolute right-4 top-4 text-[10px] text-white/40">Döndürmek için sürükle</div>
            {/* kontrol çubuğu */}
            <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/45 p-3 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <button onClick={() => animateTo(tRef.current > 0.5 ? 0 : 1)} disabled={playing}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-clay text-lg shadow-[0_4px_0_#6f3a25] transition active:translate-y-1 active:shadow-none disabled:opacity-60">
                  {tRef.current > 0.5 ? "↺" : "▶"}
                </button>
                <div className="flex-1">
                  <input type="range" min={0} max={1000} value={Math.round(t * 1000)} onChange={(e) => { tRef.current = +e.target.value / 1000; setT(tRef.current); }}
                    className="w-full accent-[#a85d3f]" aria-label="Önce / Şimdi" />
                  <div className="flex justify-between text-[10px] font-semibold text-white/50"><span>ÖNCE</span><span>ŞİMDİ</span></div>
                </div>
              </div>
            </div>
          </div>

          {/* özet kartları */}
          <div className="grid grid-cols-2 content-start gap-3">
            <Stat big label="Toplam ölçü" value={totalCm} unit="cm" i={3} />
            <Stat big label="Kilo" value={kg} unit="kg" i={4} />
            <div className="reveal col-span-2 rounded-3xl bg-white/5 p-4 ring-1 ring-white/10" style={{ ["--i" as any]: 5 }}>
              <div className="text-xs font-semibold uppercase tracking-wide text-white/50">En çok incelen bölge</div>
              <div className="mt-1 text-2xl font-black">{best ? `${best.label} · ${Math.abs(best.d!).toFixed(1).replace(".", ",")} cm` : "—"}</div>
            </div>
            <div className="reveal col-span-2 space-y-2 rounded-3xl bg-white/5 p-4 ring-1 ring-white/10" style={{ ["--i" as any]: 6 }}>
              {rows.map((r, i) => {
                const pct = r.a ? Math.min(100, Math.abs((r.d ?? 0) / r.a) * 100 * 6) : 0;
                return (
                  <div key={r.key}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-white/70">{r.label}</span>
                      <span className="tabular-nums">
                        <span className="text-white/40">{r.a} → </span>{r.b}{" "}
                        <b className={(r.d ?? 0) < 0 ? "text-[#9cc28d]" : (r.d ?? 0) > 0 ? "text-[#e7a07e]" : "text-white/50"}>
                          {(r.d ?? 0) > 0 ? "+" : ""}{r.d} {r.unit}
                        </b>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full ${(r.d ?? 0) <= 0 ? "bg-[#9cc28d]" : "bg-[#e7a07e]"}`} style={{ width: `${pct * t}%`, transition: "width .15s linear" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-white/35">Değişimler 3D modelde daha net görünsün diye abartılı gösterilir; sayılar gerçek ölçümlerdir.</p>
      </section>

      {/* ZAMAN ÇİZELGESİ */}
      {measurements.length > 2 && (
        <section className="mx-auto max-w-6xl px-4 py-6">
          <h2 className="mb-3 text-xl font-bold">Ölçüm yolculuğun</h2>
          <div className="grid gap-3 text-ink sm:grid-cols-2 lg:grid-cols-4">
            {MEASURE_FIELDS.map((f) => ({ f, pts: measurements.filter((m) => m[f.key] != null).map((m) => ({ x: new Date(m.measured_at + "T12:00:00").toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }), y: Number(m[f.key]) })) }))
              .filter((x) => x.pts.length > 1)
              .map(({ f, pts }) => <MiniChart key={f.key} label={f.label} unit={f.unit} points={pts} />)}
          </div>
        </section>
      )}

      <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-center text-sm text-white/45">
        {startDate && <div>CORNER Pilates’e başlangıç: {fmtD(startDate)}</div>}
        <div className="mt-1">Harika gidiyorsun {firstName}, devam! 💪</div>
        {typeof navigator !== "undefined" && "share" in navigator && (
          <button onClick={() => navigator.share({ title: "CORNER Pilates gelişimim", url: location.href }).catch(() => {})} className="btn press mt-4 bg-white text-ink">Paylaş</button>
        )}
      </footer>
    </div>
  );
}

function Stat({ label, value, unit, i, big }: { label: string; value: number | null; unit: string; i: number; big?: boolean }) {
  const good = value != null && value < 0;
  return (
    <div className="reveal rounded-3xl bg-white/5 p-4 ring-1 ring-white/10" style={{ ["--i" as any]: i }}>
      <div className="text-xs font-semibold uppercase tracking-wide text-white/50">{label}</div>
      <div className={`${big ? "text-3xl sm:text-4xl" : "text-2xl"} mt-1 whitespace-nowrap font-black tabular-nums ${good ? "text-[#9cc28d]" : value ? "text-[#e7a07e]" : ""}`}>
        {value == null ? "—" : <CountUp to={value} decimals={1} prefix={value > 0 ? "+" : ""} suffix={` ${unit}`} duration={2200} />}
      </div>
    </div>
  );
}
