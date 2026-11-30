import { dataset, getTeam } from "@/lib/data";
import { MAP_LABELS } from "@/lib/types";
import { playerProfile } from "@/lib/analytics/players";
import { playerRatingTrend } from "@/lib/analytics/trends";
import PlayersTable, { type PlayerRow } from "@/components/PlayersTable";

export default function PlayersIndex() {
  const rows: PlayerRow[] = dataset.players.map((p) => {
    const prof = playerProfile(p.id);
    const trend = playerRatingTrend(p.id);
    return {
      id: p.id,
      nickname: p.nickname,
      teamId: p.teamId,
      teamShort: getTeam(p.teamId).shortName,
      role: p.role,
      rating: prof.overall.rating,
      kd: prof.overall.kd,
      adr: prof.overall.adr,
      hsPct: prof.overall.hsPct,
      ttkMs: prof.overall.ttkMs,
      ttfsMs: prof.overall.ttfsMs,
      slopePer30d: trend.slopePer30d,
      direction: trend.direction,
      bestMap: prof.bestMap ? MAP_LABELS[prof.bestMap] : "—",
    };
  });

  return (
    <div className="space-y-6">
      <section>
        <p className="stat-label">All {rows.length} players at the major</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">Players</h1>
        <p className="mt-2 text-sm text-slate-400">Click a column header to sort.</p>
      </section>
      <PlayersTable rows={rows} />
    </div>
  );
}
