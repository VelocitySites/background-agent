import type { TrendPoint } from "@/lib/analytics/trends";

export default function Sparkline({
  points,
  width = 220,
  height = 48,
  color = "#f5a623",
  baseline,
}: {
  points: TrendPoint[];
  width?: number;
  height?: number;
  color?: string;
  baseline?: number;
}) {
  if (points.length < 2) return <div className="text-xs text-slate-600">not enough data</div>;
  const values = points.map((p) => p.value);
  const min = Math.min(...values, baseline ?? Infinity);
  const max = Math.max(...values, baseline ?? -Infinity);
  const pad = (max - min) * 0.15 || 0.1;
  const lo = min - pad;
  const hi = max + pad;
  const x = (i: number) => (i / (points.length - 1)) * (width - 4) + 2;
  const y = (v: number) => height - 3 - ((v - lo) / (hi - lo)) * (height - 6);
  const d = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} className="overflow-visible">
      {baseline !== undefined && (
        <line
          x1={0}
          x2={width}
          y1={y(baseline)}
          y2={y(baseline)}
          stroke="#475569"
          strokeDasharray="3 3"
          strokeWidth={1}
        />
      )}
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(points.length - 1)} cy={y(values[values.length - 1])} r={3} fill={color} />
    </svg>
  );
}
