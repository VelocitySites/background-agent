"use client";

import { useState } from "react";
import clsx from "clsx";
import type { MapRoleCard } from "@/lib/analytics/roles";
import { pct, num } from "@/lib/format";

export interface MapRolesData {
  map: string;
  label: string;
  cards: MapRoleCard[];
}

export default function MapRolesTabs({ data }: { data: MapRolesData[] }) {
  const playable = data.filter((d) => d.cards.some((c) => c.mapsPlayed > 0));
  const [active, setActive] = useState(playable[0]?.map ?? data[0].map);
  const current = data.find((d) => d.map === active)!;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {data.map((d) => {
          const played = d.cards.reduce((s, c) => Math.max(s, c.mapsPlayed), 0);
          return (
            <button
              key={d.map}
              onClick={() => setActive(d.map)}
              className={clsx(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                d.map === active
                  ? "bg-accent text-ink-950"
                  : played === 0
                    ? "bg-ink-800/50 text-slate-600"
                    : "bg-ink-800 text-slate-300 hover:bg-ink-700",
              )}
            >
              {d.label}
              <span className="ml-1.5 font-mono opacity-60">{played}</span>
            </button>
          );
        })}
      </div>
      {current.cards.every((c) => c.mapsPlayed === 0) ? (
        <p className="rounded-lg border border-down/30 bg-down/5 px-4 py-3 text-sm text-slate-400">
          No maps played — this is effectively a permaban / untested map for the team.
        </p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Player</th>
                <th>Role</th>
                <th>CT position</th>
                <th>T-side job</th>
                <th className="text-right">Rating</th>
                <th className="text-right">Entry share</th>
                <th className="text-right">A-side %</th>
                <th className="text-right">Entry WR</th>
              </tr>
            </thead>
            <tbody>
              {current.cards.map((c) => (
                <tr key={c.playerId}>
                  <td className="font-semibold text-white">{c.nickname}</td>
                  <td className="text-slate-400">{c.role}</td>
                  <td className="text-slate-300">{c.ctPosition}</td>
                  <td className="text-slate-300">{c.tAssignment}</td>
                  <td className="text-right font-mono">{c.mapsPlayed > 0 ? num(c.rating) : "—"}</td>
                  <td className="text-right font-mono">{pct(c.entryShare)}</td>
                  <td className="text-right font-mono">{pct(c.aShare)}</td>
                  <td className="text-right font-mono">{pct(c.entryWinRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
