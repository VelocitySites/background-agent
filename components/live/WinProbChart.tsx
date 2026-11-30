"use client";

export interface ProbPoint {
  round: number;
  p: number;
}

export default function WinProbChart({
  history,
  labelA,
  labelB,
  width = 640,
  height = 160,
}: {
  history: ProbPoint[];
  labelA: string;
  labelB: string;
  width?: number;
  height?: number;
}) {
  const maxRound = Math.max(24, history.length - 1);
  const x = (i: number) => 36 + (i / maxRound) * (width - 48);
  const y = (p: number) => 10 + (1 - p) * (height - 30);
  const d = history
    .map((pt, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(pt.p).toFixed(1)}`)
    .join(" ");
  const last = history[history.length - 1];
  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      {[0.25, 0.5, 0.75].map((g) => (
        <g key={g}>
          <line
            x1={36}
            x2={width - 12}
            y1={y(g)}
            y2={y(g)}
            stroke={g === 0.5 ? "#475569" : "#1e293b"}
            strokeWidth={1}
            strokeDasharray={g === 0.5 ? "4 4" : undefined}
          />
          <text x={2} y={y(g) + 3} fill="#64748b" fontSize={9} fontFamily="monospace">
            {Math.round(g * 100)}%
          </text>
        </g>
      ))}
      <text x={38} y={y(0.97)} fill="#94a3b8" fontSize={9} fontFamily="monospace">
        {labelA} wins
      </text>
      <text x={38} y={y(0.06)} fill="#94a3b8" fontSize={9} fontFamily="monospace">
        {labelB} wins
      </text>
      {history.length >= 2 && (
        <path d={d} fill="none" stroke="#f5a623" strokeWidth={2} strokeLinejoin="round" />
      )}
      {last && <circle cx={x(history.length - 1)} cy={y(last.p)} r={3.5} fill="#f5a623" />}
    </svg>
  );
}
