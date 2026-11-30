"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import TrendBadge from "@/components/TrendBadge";

export interface PlayerRow {
  id: string;
  nickname: string;
  teamId: string;
  teamShort: string;
  role: string;
  rating: number;
  kd: number;
  adr: number;
  hsPct: number;
  ttkMs: number;
  ttfsMs: number;
  slopePer30d: number;
  direction: "up" | "down" | "flat";
  bestMap: string;
}

type SortKey = "rating" | "kd" | "adr" | "hsPct" | "ttkMs" | "ttfsMs" | "slopePer30d";

const COLUMNS: Array<{ key: SortKey; label: string; asc?: boolean }> = [
  { key: "rating", label: "Rating" },
  { key: "kd", label: "K/D" },
  { key: "adr", label: "ADR" },
  { key: "hsPct", label: "HS%" },
  { key: "ttkMs", label: "TTK", asc: true },
  { key: "ttfsMs", label: "TTFS", asc: true },
  { key: "slopePer30d", label: "Form /30d" },
];

export default function PlayersTable({ rows }: { rows: PlayerRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("rating");
  const [asc, setAsc] = useState(false);

  const sorted = useMemo(
    () => [...rows].sort((a, b) => (asc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey])),
    [rows, sortKey, asc],
  );

  const onSort = (key: SortKey) => {
    if (key === sortKey) setAsc((v) => !v);
    else {
      setSortKey(key);
      setAsc(COLUMNS.find((c) => c.key === key)?.asc ?? false);
    }
  };

  return (
    <div className="card overflow-x-auto">
      <table className="table-base">
        <thead>
          <tr>
            <th className="w-8 text-right">#</th>
            <th>Player</th>
            <th>Team</th>
            <th>Role</th>
            {COLUMNS.map((c) => (
              <th key={c.key} className="text-right">
                <button
                  onClick={() => onSort(c.key)}
                  className={clsx(
                    "uppercase tracking-wider hover:text-slate-300",
                    c.key === sortKey ? "text-accent" : undefined,
                  )}
                >
                  {c.label}
                  {c.key === sortKey && <span className="ml-0.5">{asc ? "↑" : "↓"}</span>}
                </button>
              </th>
            ))}
            <th>Best map</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={r.id}>
              <td className="text-right font-mono text-xs text-slate-600">{i + 1}</td>
              <td>
                <Link href={`/players/${r.id}`} className="font-semibold text-white hover:text-accent">
                  {r.nickname}
                </Link>
              </td>
              <td>
                <Link href={`/teams/${r.teamId}`} className="font-mono text-xs text-slate-400 hover:text-slate-200">
                  {r.teamShort}
                </Link>
              </td>
              <td className="text-xs text-slate-500">{r.role}</td>
              <td className="text-right font-mono">{r.rating.toFixed(2)}</td>
              <td className="text-right font-mono">{r.kd.toFixed(2)}</td>
              <td className="text-right font-mono">{r.adr.toFixed(1)}</td>
              <td className="text-right font-mono">{(r.hsPct * 100).toFixed(1)}%</td>
              <td className="text-right font-mono">{Math.round(r.ttkMs)}ms</td>
              <td className="text-right font-mono">{(r.ttfsMs / 1000).toFixed(1)}s</td>
              <td className="text-right">
                <TrendBadge direction={r.direction} slopePer30d={r.slopePer30d} />
              </td>
              <td className="text-xs text-slate-400">{r.bestMap}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
