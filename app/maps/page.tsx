import Link from "next/link";
import { dataset, getTeam } from "@/lib/data";
import { MAPS, MAP_LABELS } from "@/lib/types";
import { mapMeta } from "@/lib/analytics/predict";
import { teamVetoProfile } from "@/lib/analytics/veto";
import Bar from "@/components/Bar";
import { pct } from "@/lib/format";

export default function MapsPage() {
  const profiles = dataset.teams.map((t) => teamVetoProfile(t.id));
  const rows = MAPS.map((m) => {
    const meta = mapMeta(m);
    const ranked = [...profiles]
      .filter((p) => p.maps[m].played >= 4)
      .sort((a, b) => b.maps[m].winRate - a.maps[m].winRate);
    return { map: m, meta, best: ranked.slice(0, 3), banners: profiles.filter((p) => p.permabans.includes(m)) };
  }).sort((a, b) => b.meta.played - a.meta.played);
  const maxPlayed = Math.max(...rows.map((r) => r.meta.played));

  return (
    <div className="space-y-8">
      <section>
        <p className="stat-label">Across all tracked series</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">Map meta</h1>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((r) => (
          <div key={r.map} className="card p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold text-white">{MAP_LABELS[r.map]}</h2>
              <span className="font-mono text-xs text-slate-500">
                {r.meta.played} played · {r.meta.picks} picks · {r.meta.bans} bans
              </span>
            </div>
            <Bar value={r.meta.played / maxPlayed} className="mt-2" />
            <div className="mt-4 space-y-1.5">
              <p className="stat-label">Strongest teams (min 4 played)</p>
              {r.best.map((p) => {
                const rec = p.maps[r.map];
                return (
                  <div key={p.teamId} className="flex items-center gap-3 text-sm">
                    <Link
                      href={`/teams/${p.teamId}`}
                      className="w-14 font-mono text-xs font-semibold text-slate-300 hover:text-accent"
                    >
                      {getTeam(p.teamId).shortName}
                    </Link>
                    <Bar value={rec.winRate} color="bg-up" className="w-28" />
                    <span className="whitespace-nowrap font-mono text-xs text-slate-400">
                      {pct(rec.winRate)} ({rec.wins}-{rec.played - rec.wins})
                    </span>
                  </div>
                );
              })}
              {r.banners.length > 0 && (
                <p className="pt-2 text-xs text-slate-500">
                  <span className="font-semibold text-down">Permabanned by:</span>{" "}
                  {r.banners.map((p) => getTeam(p.teamId).shortName).join(", ")}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
