// Bağımlılıksız küçük çizgi grafik (vücut ölçüsü gelişimi için)
export function MiniChart({ points, label, unit }: { points: { x: string; y: number }[]; label: string; unit: string }) {
  if (points.length < 2) {
    return (
      <div className="rounded-xl bg-sand p-3">
        <div className="text-xs font-semibold text-black/55">{label}</div>
        <div className="mt-1 text-xl font-bold">{points[0] ? `${points[0].y} ${unit}` : "—"}</div>
        <div className="text-xs text-black/40">Grafik için en az 2 ölçüm gerekli</div>
      </div>
    );
  }
  const W = 300, H = 90, P = 8;
  const ys = points.map((p) => p.y);
  const min = Math.min(...ys), max = Math.max(...ys);
  const span = max - min || 1;
  const xy = points.map((p, i) => [P + (i * (W - 2 * P)) / (points.length - 1), H - P - ((p.y - min) * (H - 2 * P)) / span]);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const first = ys[0], last = ys[ys.length - 1];
  const diff = +(last - first).toFixed(1);
  return (
    <div className="rounded-xl bg-sand p-3">
      <div className="flex items-baseline justify-between">
        <div className="text-xs font-semibold text-black/55">{label}</div>
        <div className={`text-xs font-bold ${diff < 0 ? "text-sage" : diff > 0 ? "text-clay" : "text-black/50"}`}>
          {diff > 0 ? "+" : ""}
          {diff} {unit}
        </div>
      </div>
      <div className="text-xl font-bold">
        {last} <span className="text-sm font-medium text-black/50">{unit}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-20 w-full" preserveAspectRatio="none">
        <path d={d} fill="none" stroke="#a85d3f" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3" fill="#a85d3f">
            <title>{`${points[i].x}: ${points[i].y} ${unit}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-[10px] text-black/40">
        <span>{points[0].x}</span>
        <span>{points[points.length - 1].x}</span>
      </div>
    </div>
  );
}

export { MEASURE_FIELDS } from "./fields";
