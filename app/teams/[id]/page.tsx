import Link from "next/link";
import { notFound } from "next/navigation";
import { dataset, getTeam, seriesForTeam, teamPlayers } from "@/lib/data";
import { MAPS, MAP_LABELS } from "@/lib/types";
import { teamVetoProfile } from "@/lib/analytics/veto";
import { teamFormTrend, playerRatingTrend } from "@/lib/analytics/trends";
import { playerProfile } from "@/lib/analytics/players";
import { teamMapRoles } from "@/lib/analytics/roles";
import { teamSynergy } from "@/lib/analytics/synergy";
import clsx from "clsx";
import TrendBadge from "@/components/TrendBadge";
import Sparkline from "@/components/Sparkline";
import Bar from "@/components/Bar";
import MapRolesTabs from "@/components/MapRolesTabs";
import { pct, num } from "@/lib/format";

export function generateStaticParams() {
  return dataset.teams.map((t) => ({ id: t.id }));
}

export default function TeamPage({ params }: { params: { id: string } }) {
  const team = dataset.teams.find((t) => t.id === params.id);
  if (!team) notFound();
  const veto = teamVetoProfile(team.id);
  const form = teamFormTrend(team.id);
  const players = teamPlayers(team.id);
  const rolesData = MAPS.map((m) => ({
    map: m,
    label: MAP_LABELS[m],
    cards: teamMapRoles(team.id, m),
  }));
  const mapRows = [...MAPS].sort((a, b) => veto.maps[b].strength - veto.maps[a].strength);

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end gap-6">
        <div>
          <p className="stat-label">
            {team.region} · seed #{team.seed} · {veto.seriesCount} series tracked
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">{team.name}</h1>
        </div>
        <div className="flex items-center gap-3 pb-1">
          <span className="stat-label">round-share form</span>
          <TrendBadge direction={form.direction} slopePer30d={form.slopePer30d} />
          <Sparkline points={form.points} baseline={0.5} width={180} height={40} color="#60a5fa" />
        </div>
      </section>

      {veto.permabans.length > 0 && (
        <div className="rounded-lg border border-down/30 bg-down/5 px-4 py-3 text-sm">
          <span className="font-bold text-down">Permaban detected:</span>{" "}
          {veto.permabans.map((m) => (
            <span key={m} className="text-slate-300">
              {MAP_LABELS[m]} — first ban in {pct(veto.maps[m].firstBanRate)} of series (
              {veto.maps[m].played} played all window).{" "}
            </span>
          ))}
          <span className="text-slate-500">
            Expect opponents to never waste a ban here; it anchors every veto this team plays.
          </span>
        </div>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Map pool</h2>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Map</th>
                <th>Record</th>
                <th className="w-44">Win rate</th>
                <th className="text-right">Round share</th>
                <th className="text-right">Pick rate</th>
                <th className="text-right">Ban rate</th>
                <th className="text-right">First ban</th>
              </tr>
            </thead>
            <tbody>
              {mapRows.map((m) => {
                const r = veto.maps[m];
                const perma = veto.permabans.includes(m);
                return (
                  <tr key={m} className={perma ? "opacity-50" : undefined}>
                    <td className="font-semibold text-white">
                      {MAP_LABELS[m]}
                      {perma && <span className="ml-2 text-[10px] font-bold uppercase text-down">perma</span>}
                      {veto.comfortPicks.includes(m) && (
                        <span className="ml-2 text-[10px] font-bold uppercase text-up">comfort</span>
                      )}
                    </td>
                    <td className="font-mono text-slate-400">
                      {r.wins}-{r.played - r.wins}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Bar
                          value={r.played > 0 ? r.winRate : 0}
                          color={r.winRate >= 0.5 ? "bg-up" : "bg-down"}
                          className="w-28"
                        />
                        <span className="font-mono text-xs">{r.played > 0 ? pct(r.winRate) : "—"}</span>
                      </div>
                    </td>
                    <td className="text-right font-mono">{r.played > 0 ? pct(r.roundWinShare) : "—"}</td>
                    <td className="text-right font-mono">{pct(r.pickRate)}</td>
                    <td className="text-right font-mono">{pct(r.banRate)}</td>
                    <td className="text-right font-mono">{pct(r.firstBanRate)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Recent results</h2>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th></th>
                <th>Opponent</th>
                <th>Maps</th>
                <th>Event</th>
              </tr>
            </thead>
            <tbody>
              {[...seriesForTeam(team.id)]
                .sort((x, y) => y.date.localeCompare(x.date))
                .slice(0, 8)
                .map((s) => {
                  const oppId = s.teamIds[0] === team.id ? s.teamIds[1] : s.teamIds[0];
                  const won = s.winnerId === team.id;
                  return (
                    <tr key={s.id}>
                      <td className="font-mono text-xs text-slate-500">{s.date}</td>
                      <td className={clsx("font-bold", won ? "text-up" : "text-down")}>
                        {won ? "W" : "L"}
                      </td>
                      <td>
                        <Link
                          href={`/teams/${oppId}`}
                          className="font-semibold text-slate-300 hover:text-accent"
                        >
                          {getTeam(oppId).name}
                        </Link>
                      </td>
                      <td className="font-mono text-xs text-slate-400">
                        {s.maps
                          .map(
                            (m) =>
                              `${MAP_LABELS[m.map]} ${m.rounds[team.id] ?? 0}-${m.rounds[oppId] ?? 0}`,
                          )
                          .join(" · ")}
                      </td>
                      <td className="max-w-48 truncate text-xs text-slate-600">{s.event}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Roster</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {players.map((p) => {
            const prof = playerProfile(p.id);
            const trend = playerRatingTrend(p.id);
            return (
              <Link key={p.id} href={`/players/${p.id}`} className="card group p-4 transition hover:border-accent/50">
                <div className="flex items-baseline justify-between">
                  <span className="font-bold text-white group-hover:text-accent">{p.nickname}</span>
                  <span className="text-[11px] text-slate-500">{p.role}</span>
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white">
                  {num(prof.overall.rating)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  HS {pct(prof.overall.hsPct)} · TTK {Math.round(prof.overall.ttkMs)}ms
                </div>
                <div className="mt-2">
                  <TrendBadge direction={trend.direction} slopePer30d={trend.slopePer30d} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold text-white">Synergy matrix</h2>
        <p className="mb-3 max-w-3xl text-sm text-slate-500">
          Read across: when the row player runs hot (rating well above their norm), how the team&apos;s
          map win rate and each teammate&apos;s rating respond. Correlation over the tracked window,
          not causation.
        </p>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>When hot…</th>
                <th className="text-right">Team WR hot</th>
                <th className="text-right">WR cold</th>
                <th className="text-right">Swing</th>
                {players.map((p) => (
                  <th key={p.id} className="text-right">
                    {p.nickname}
                  </th>
                ))}
                <th className="text-right">Opp Δ</th>
              </tr>
            </thead>
            <tbody>
              {teamSynergy(team.id).map((imp) => (
                <tr key={imp.playerId}>
                  <td>
                    <Link href={`/players/${imp.playerId}`} className="font-semibold text-white hover:text-accent">
                      {imp.nickname}
                    </Link>
                    {!imp.reliable && <span className="ml-1 text-[10px] text-slate-600">thin</span>}
                  </td>
                  <td className="text-right font-mono text-up">{pct(imp.winRateHot)}</td>
                  <td className="text-right font-mono text-down">{pct(imp.winRateCold)}</td>
                  <td className="text-right font-mono text-slate-200">
                    {imp.winRateHot - imp.winRateCold >= 0 ? "+" : ""}
                    {Math.round((imp.winRateHot - imp.winRateCold) * 100)}pp
                  </td>
                  {players.map((p) => {
                    if (p.id === imp.playerId)
                      return (
                        <td key={p.id} className="text-right font-mono text-slate-600">
                          —
                        </td>
                      );
                    const t = imp.teammates.find((x) => x.playerId === p.id);
                    const v = t?.liftWhenHot ?? 0;
                    return (
                      <td
                        key={p.id}
                        className={clsx("text-right font-mono", v >= 0.03 ? "text-up" : v <= -0.03 ? "text-down" : "text-slate-400")}
                      >
                        {v >= 0 ? "+" : ""}
                        {v.toFixed(2)}
                      </td>
                    );
                  })}
                  <td
                    className={clsx(
                      "text-right font-mono",
                      imp.oppDeltaWhenHot <= 0 ? "text-up" : "text-down",
                    )}
                  >
                    {imp.oppDeltaWhenHot >= 0 ? "+" : ""}
                    {imp.oppDeltaWhenHot.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold text-white">Who plays where</h2>
        <p className="mb-3 text-sm text-slate-500">
          Scouted CT positions and T-side jobs per map, with observed entry behaviour (share of the
          team&apos;s opening attempts, A/B split, success rate) from the tracked window.
        </p>
        <MapRolesTabs data={rolesData} />
      </section>
    </div>
  );
}
