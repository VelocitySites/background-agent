import Link from "next/link";
import { dataset, getPlayer, getTeam } from "@/lib/data";
import { teamFormTrend } from "@/lib/analytics/trends";
import { teamVetoProfile } from "@/lib/analytics/veto";
import { topMovers } from "@/lib/analytics/predict";
import { biggestSwings } from "@/lib/analytics/synergy";
import TrendBadge from "@/components/TrendBadge";
import { MAP_LABELS } from "@/lib/types";
import { num } from "@/lib/format";

export default function Overview() {
  const teams = [...dataset.teams].sort((a, b) => a.seed - b.seed);
  const { rising, falling } = topMovers(6);

  return (
    <div className="space-y-10">
      <section>
        <p className="stat-label">Event intelligence</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
          PGL Singapore Major 2026
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Sixteen teams, three months of tier-1 match data. Map-specific player performance,
          form direction, veto habits and series predictions — built to answer{" "}
          <em>who plays where, on which maps, and how it ends</em>. Start with a team, or jump
          straight to the{" "}
          <Link href="/matchup" className="font-semibold text-accent hover:underline">
            matchup predictor
          </Link>
          .
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Form watch — last 90 days</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-4">
            <p className="stat-label mb-2 text-up">Trending up</p>
            <ul className="divide-y divide-ink-800">
              {rising.map((m) => (
                <li key={m.playerId} className="flex items-center gap-3 py-1.5 text-sm">
                  <Link href={`/players/${m.playerId}`} className="w-24 font-semibold text-white hover:text-accent">
                    {m.nickname}
                  </Link>
                  <Link href={`/teams/${m.teamId}`} className="w-14 font-mono text-xs text-slate-500 hover:text-slate-300">
                    {getTeam(m.teamId).shortName}
                  </Link>
                  <span className="font-mono text-xs text-slate-400">recent {num(m.recentAvg)}</span>
                  <span className="ml-auto">
                    <TrendBadge direction={m.direction} slopePer30d={m.slopePer30d} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-4">
            <p className="stat-label mb-2 text-down">Trending down</p>
            <ul className="divide-y divide-ink-800">
              {falling.map((m) => (
                <li key={m.playerId} className="flex items-center gap-3 py-1.5 text-sm">
                  <Link href={`/players/${m.playerId}`} className="w-24 font-semibold text-white hover:text-accent">
                    {m.nickname}
                  </Link>
                  <Link href={`/teams/${m.teamId}`} className="w-14 font-mono text-xs text-slate-500 hover:text-slate-300">
                    {getTeam(m.teamId).shortName}
                  </Link>
                  <span className="font-mono text-xs text-slate-400">recent {num(m.recentAvg)}</span>
                  <span className="ml-auto">
                    <TrendBadge direction={m.direction} slopePer30d={m.slopePer30d} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="card mt-4 p-4">
          <p className="stat-label mb-2">Dependency watch — biggest hot/cold win-rate swings</p>
          <div className="grid gap-x-6 gap-y-1.5 md:grid-cols-2">
            {biggestSwings(8).map((s) => (
              <div key={s.playerId} className="flex items-baseline gap-2 text-sm">
                <Link href={`/players/${s.playerId}`} className="w-24 shrink-0 font-semibold text-white hover:text-accent">
                  {s.nickname}
                </Link>
                <Link
                  href={`/teams/${getPlayer(s.playerId).teamId}`}
                  className="w-12 shrink-0 font-mono text-xs text-slate-500 hover:text-slate-300"
                >
                  {getTeam(getPlayer(s.playerId).teamId).shortName}
                </Link>
                <span className="text-xs text-slate-400">
                  win <span className="font-mono text-up">{Math.round(s.winRateHot * 100)}%</span> hot ·{" "}
                  <span className="font-mono text-down">{Math.round(s.winRateCold * 100)}%</span> cold
                </span>
                <span className="ml-auto font-mono text-xs font-semibold text-accent">
                  {Math.round(s.swing * 100)}pp
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-600">
            How strongly a team&apos;s map results track one player outperforming vs underperforming his baseline.
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Teams</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {teams.map((t) => {
            const form = teamFormTrend(t.id);
            const veto = teamVetoProfile(t.id);
            return (
              <Link
                key={t.id}
                href={`/teams/${t.id}`}
                className="card group p-4 transition hover:border-accent/50"
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-bold text-white group-hover:text-accent">{t.shortName}</span>
                  <span className="font-mono text-[11px] text-slate-600">#{t.seed}</span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">{t.name}</p>
                <div className="mt-3 flex items-center gap-2">
                  <TrendBadge direction={form.direction} />
                  {veto.permabans.length > 0 && (
                    <span className="rounded-full bg-down/10 px-2 py-0.5 text-[11px] font-semibold text-down">
                      bans {veto.permabans.map((m) => MAP_LABELS[m]).join(", ")}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
