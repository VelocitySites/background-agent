import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { dataset, getTeam } from "@/lib/data";
import { MAP_LABELS, MAPS } from "@/lib/types";
import { playerLines, playerProfile } from "@/lib/analytics/players";
import { playerRatingTrend } from "@/lib/analytics/trends";
import { playerImpact, HOT_THRESHOLD } from "@/lib/analytics/synergy";
import TrendBadge from "@/components/TrendBadge";
import Sparkline from "@/components/Sparkline";
import { pct, num, signed, signedPct, signedMs } from "@/lib/format";

export function generateStaticParams() {
  return dataset.players.map((p) => ({ id: p.id }));
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="stat-label">{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold text-white">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}

export default function PlayerPage({ params }: { params: { id: string } }) {
  const player = dataset.players.find((p) => p.id === params.id);
  if (!player) notFound();
  const team = getTeam(player.teamId);
  const prof = playerProfile(player.id);
  const trend = playerRatingTrend(player.id);
  const impact = playerImpact(player.id);
  const o = prof.overall;

  return (
    <div className="space-y-10">
      <section>
        <p className="stat-label">
          <Link href={`/teams/${team.id}`} className="hover:text-accent">
            {team.name}
          </Link>{" "}
          · {player.role}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">{player.nickname}</h1>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Rating" value={num(o.rating)} sub={`${o.mapsPlayed} maps`} />
        <StatCard label="K/D" value={num(o.kd)} sub={`${o.kills} K / ${o.deaths} D`} />
        <StatCard label="ADR" value={o.adr.toFixed(1)} />
        <StatCard label="Headshot %" value={pct(o.hsPct, 1)} />
        <StatCard label="Time to kill" value={`${Math.round(o.ttkMs)}ms`} sub="avg won-duel conversion" />
        <StatCard
          label="Time to first shot"
          value={`${(o.ttfsMs / 1000).toFixed(1)}s`}
          sub="avg from round start"
        />
        <StatCard
          label="Smoke accuracy"
          value={pct(1 - o.smokeMissRate, 1)}
          sub={`${o.smokesMissed}/${o.smokesThrown} missed · ${o.teammatesFlashed} team-flashed`}
        />
        <StatCard
          label="Entry success"
          value={o.entryAttempts > 0 ? pct(o.entryWinRate) : "—"}
          sub={`${o.entryAttempts} attempts · ${pct(o.aShare)} A-side`}
        />
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="stat-label">Form direction — rating per series</p>
            <div className="mt-1 flex items-center gap-3">
              <TrendBadge direction={trend.direction} slopePer30d={trend.slopePer30d} />
              <span className="text-sm text-slate-400">
                recent <span className="font-mono text-white">{num(trend.recentAvg)}</span> vs window avg{" "}
                <span className="font-mono text-white">{num(trend.baselineAvg)}</span>
              </span>
            </div>
          </div>
          <div className="ml-auto">
            <Sparkline
              points={trend.points}
              baseline={trend.baselineAvg}
              width={420}
              height={72}
              color={trend.direction === "down" ? "#f87171" : trend.direction === "up" ? "#34d399" : "#94a3b8"}
            />
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Recent maps</h2>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Opponent</th>
                <th>Map</th>
                <th className="text-right">Rating</th>
                <th className="text-right">K-D</th>
                <th className="text-right">ADR</th>
                <th className="text-right">HS%</th>
                <th className="text-right">TTK</th>
              </tr>
            </thead>
            <tbody>
              {playerLines(player.id)
                .slice(-10)
                .reverse()
                .map((l, i) => (
                  <tr key={`${l.seriesId}-${l.map}-${i}`}>
                    <td className="font-mono text-xs text-slate-500">{l.date}</td>
                    <td>
                      <Link
                        href={`/teams/${l.opponentId}`}
                        className="font-semibold text-slate-300 hover:text-accent"
                      >
                        {getTeam(l.opponentId).shortName}
                      </Link>
                    </td>
                    <td className="text-slate-300">{MAP_LABELS[l.map]}</td>
                    <td
                      className={clsx(
                        "text-right font-mono",
                        l.line.rating >= 1.05 ? "text-up" : l.line.rating <= 0.9 ? "text-down" : "text-slate-300",
                      )}
                    >
                      {num(l.line.rating)}
                    </td>
                    <td className="text-right font-mono">
                      {l.line.kills}-{l.line.deaths}
                    </td>
                    <td className="text-right font-mono">{l.line.adr.toFixed(0)}</td>
                    <td className="text-right font-mono">
                      {l.line.kills > 0 ? pct(l.line.headshots / l.line.kills) : "—"}
                    </td>
                    <td className="text-right font-mono">{l.line.ttkMs}ms</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold text-white">Map-by-map performance</h2>
        <p className="mb-3 text-sm text-slate-500">
          Deltas are vs this player&apos;s own all-map baseline — the &quot;map-change
          difference&quot; in HS%, time-to-kill and output.
        </p>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Map</th>
                <th className="text-right">Maps</th>
                <th className="text-right">Rating</th>
                <th className="text-right">Δ rating</th>
                <th className="text-right">HS%</th>
                <th className="text-right">Δ HS</th>
                <th className="text-right">TTK</th>
                <th className="text-right">Δ TTK</th>
                <th className="text-right">ADR</th>
                <th className="text-right">K/D</th>
                <th className="text-right">A-side entries</th>
              </tr>
            </thead>
            <tbody>
              {prof.perMap.map((m) => (
                <tr key={m.map}>
                  <td className="font-semibold text-white">
                    {MAP_LABELS[m.map]}
                    {m.map === prof.bestMap && (
                      <span className="ml-2 text-[10px] font-bold uppercase text-up">best</span>
                    )}
                    {m.map === prof.worstMap && (
                      <span className="ml-2 text-[10px] font-bold uppercase text-down">worst</span>
                    )}
                  </td>
                  <td className="text-right font-mono text-slate-400">{m.mapsPlayed}</td>
                  <td className="text-right font-mono">{num(m.rating)}</td>
                  <td className={clsx("text-right font-mono", m.dRating >= 0 ? "text-up" : "text-down")}>
                    {signed(m.dRating)}
                  </td>
                  <td className="text-right font-mono">{pct(m.hsPct, 1)}</td>
                  <td className={clsx("text-right font-mono", m.dHsPct >= 0 ? "text-up" : "text-down")}>
                    {signedPct(m.dHsPct)}
                  </td>
                  <td className="text-right font-mono">{Math.round(m.ttkMs)}ms</td>
                  <td className={clsx("text-right font-mono", m.dTtkMs <= 0 ? "text-up" : "text-down")}>
                    {signedMs(m.dTtkMs)}
                  </td>
                  <td className="text-right font-mono">{m.adr.toFixed(1)}</td>
                  <td className="text-right font-mono">{num(m.kd)}</td>
                  <td className="text-right font-mono">
                    {m.entryAttempts > 0 ? pct(m.aShare) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold text-white">Impact on the server</h2>
        <p className="mb-3 max-w-3xl text-sm text-slate-500">
          Maps split by whether {player.nickname} ran <span className="text-up">hot</span> (rating ≥
          baseline +{HOT_THRESHOLD}) or <span className="text-down">cold</span> (≤ −{HOT_THRESHOLD}).
          These are correlations over the tracked window, not causation — a hot star both creates
          space and shares good team days.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="card p-4">
            <p className="stat-label">Team map win rate</p>
            <div className="mt-2 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-up">
                  hot <span className="text-slate-600">({impact.hotMaps} maps)</span>
                </span>
                <span className="font-mono text-white">{pct(impact.winRateHot)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">all maps</span>
                <span className="font-mono text-slate-300">{pct(impact.winRateOverall)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-down">
                  cold <span className="text-slate-600">({impact.coldMaps} maps)</span>
                </span>
                <span className="font-mono text-white">{pct(impact.winRateCold)}</span>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-600">
              swing {signedPct(impact.winRateHot - impact.winRateCold, 0)}
              {!impact.reliable && " · thin sample"}
            </p>
          </div>
          <div className="card p-4">
            <p className="stat-label">What a hot map looks like</p>
            <ul className="mt-2 space-y-1.5 font-mono text-sm text-slate-300">
              <li>rating {signed(impact.hotSignature.dRating)}</li>
              <li>TTK {signedMs(impact.hotSignature.dTtkMs)}</li>
              <li>first shot {signedMs(impact.hotSignature.dTtfsMs)}</li>
              <li>HS {signedPct(impact.hotSignature.dHsPct)}</li>
            </ul>
          </div>
          <div className="card p-4">
            <p className="stat-label">Opponent suppression</p>
            <div className="mt-2 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">opp rating vs their norm, hot</span>
                <span className={clsx("font-mono", impact.oppDeltaWhenHot <= 0 ? "text-up" : "text-down")}>
                  {signed(impact.oppDeltaWhenHot)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">opp rating vs their norm, cold</span>
                <span className="font-mono text-slate-300">{signed(impact.oppDeltaWhenCold)}</span>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-600">
              negative = the other five play below their own baselines
            </p>
          </div>
        </div>
        <div className="card mt-3 overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Teammate</th>
                <th className="text-right">Lift when {player.nickname} is hot</th>
                <th className="text-right">When cold</th>
                <th className="text-right">Swing</th>
              </tr>
            </thead>
            <tbody>
              {[...impact.teammates]
                .sort((x, y) => y.liftWhenHot - y.liftWhenCold - (x.liftWhenHot - x.liftWhenCold))
                .map((t) => (
                  <tr key={t.playerId}>
                    <td>
                      <Link href={`/players/${t.playerId}`} className="font-semibold text-white hover:text-accent">
                        {t.nickname}
                      </Link>
                    </td>
                    <td className={clsx("text-right font-mono", t.liftWhenHot >= 0 ? "text-up" : "text-down")}>
                      {signed(t.liftWhenHot)}
                    </td>
                    <td className={clsx("text-right font-mono", t.liftWhenCold >= 0 ? "text-up" : "text-down")}>
                      {signed(t.liftWhenCold)}
                    </td>
                    <td className="text-right font-mono text-slate-300">
                      {signed(t.liftWhenHot - t.liftWhenCold)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Positions by map</h2>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Map</th>
                <th>CT position</th>
                <th>T-side job</th>
              </tr>
            </thead>
            <tbody>
              {MAPS.map((m) => (
                <tr key={m}>
                  <td className="font-semibold text-white">{MAP_LABELS[m]}</td>
                  <td className="text-slate-300">{player.ctPositions[m]}</td>
                  <td className="text-slate-300">{player.tAssignments[m]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
