import { seriesForTeam } from "@/lib/data";
import { MAPS, type MapName, type VetoAction } from "@/lib/types";

export interface TeamMapRecord {
  map: MapName;
  played: number;
  wins: number;
  winRate: number;
  roundWinShare: number;
  /** Share of series in which this team banned the map (any ban slot). */
  banRate: number;
  /** Share of series in which this was the team's FIRST ban. */
  firstBanRate: number;
  /** Share of series in which this team picked the map. */
  pickRate: number;
  /** Blended 0..1 strength estimate with shrinkage toward 0.5. */
  strength: number;
}

export interface TeamVetoProfile {
  teamId: string;
  seriesCount: number;
  maps: Record<MapName, TeamMapRecord>;
  /** Maps banned first in >=60% of series: the "we don't practice this" tell. */
  permabans: MapName[];
  /** Most-picked comfort maps. */
  comfortPicks: MapName[];
}

export function teamVetoProfile(teamId: string): TeamVetoProfile {
  const series = seriesForTeam(teamId);
  const init = (map: MapName) => ({
    map, played: 0, wins: 0, rounds: 0, totalRounds: 0, bans: 0, firstBans: 0, picks: 0,
  });
  const acc = Object.fromEntries(MAPS.map((m) => [m, init(m)])) as Record<
    MapName,
    ReturnType<typeof init>
  >;

  for (const s of series) {
    let sawFirstBan = false;
    for (const v of s.veto) {
      if (v.teamId !== teamId) continue;
      if (v.kind === "ban") {
        acc[v.map].bans++;
        if (!sawFirstBan) {
          acc[v.map].firstBans++;
          sawFirstBan = true;
        }
      } else if (v.kind === "pick") {
        acc[v.map].picks++;
      }
    }
    for (const m of s.maps) {
      const a = acc[m.map];
      a.played++;
      if (m.winnerId === teamId) a.wins++;
      const mine = m.rounds[teamId] ?? 0;
      const total = Object.values(m.rounds).reduce((x, y) => x + y, 0);
      a.rounds += mine;
      a.totalRounds += total;
    }
  }

  const n = Math.max(series.length, 1);
  const maps = Object.fromEntries(
    MAPS.map((map) => {
      const a = acc[map];
      const winRate = a.played > 0 ? a.wins / a.played : 0.5;
      const roundWinShare = a.totalRounds > 0 ? a.rounds / a.totalRounds : 0.5;
      // Shrink toward 0.5 with a prior of 4 maps so tiny samples don't scream.
      const shrunkWin = (a.wins + 2) / (a.played + 4);
      const strength = shrunkWin * 0.6 + roundWinShare * 0.25 + (a.picks / n) * 0.3 - (a.bans / n) * 0.2 + 0.075;
      return [
        map,
        {
          map,
          played: a.played,
          wins: a.wins,
          winRate,
          roundWinShare,
          banRate: a.bans / n,
          firstBanRate: a.firstBans / n,
          pickRate: a.picks / n,
          strength: Math.min(1, Math.max(0, strength)),
        },
      ];
    }),
  ) as Record<MapName, TeamMapRecord>;

  const permabans = MAPS.filter((m) => maps[m].firstBanRate >= 0.6);
  const comfortPicks = [...MAPS]
    .sort((a, b) => maps[b].pickRate - maps[a].pickRate)
    .slice(0, 2)
    .filter((m) => maps[m].pickRate > 0.15 && maps[m].winRate >= 0.45);

  return { teamId, seriesCount: series.length, maps, permabans, comfortPicks };
}

export interface PredictedVetoStep {
  teamId: string | null;
  kind: VetoAction["kind"];
  map: MapName;
  /** Model confidence that this exact map is chosen at this step. */
  confidence: number;
  rationale: string;
}

function softmax(scores: number[], temp = 0.35): number[] {
  const mx = Math.max(...scores);
  const exps = scores.map((s) => Math.exp((s - mx) / temp));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

/**
 * Predict the full BO3 veto between two teams using each team's historical
 * ban/pick frequencies and map strengths.
 * Order: A ban, B ban, A pick, B pick, B ban, A ban, decider.
 */
export function predictVeto(aId: string, bId: string): PredictedVetoStep[] {
  const profiles: Record<string, TeamVetoProfile> = {
    [aId]: teamVetoProfile(aId),
    [bId]: teamVetoProfile(bId),
  };
  let pool = [...MAPS];
  const steps: PredictedVetoStep[] = [];

  const choose = (
    teamId: string,
    oppId: string,
    kind: "ban" | "pick",
  ): PredictedVetoStep => {
    const me = profiles[teamId].maps;
    const opp = profiles[oppId].maps;
    const scores = pool.map((m) =>
      kind === "ban"
        ? me[m].firstBanRate * 2.2 + me[m].banRate * 1.1 + opp[m].strength * 0.9 - me[m].strength * 1.2
        : me[m].strength * 1.6 + me[m].pickRate * 1.3 - opp[m].strength * 0.5,
    );
    const probs = softmax(scores);
    let best = 0;
    probs.forEach((p, i) => {
      if (p > probs[best]) best = i;
    });
    const map = pool[best];
    const r = me[map];
    const rationale =
      kind === "ban"
        ? r.firstBanRate >= 0.6
          ? `permaban — first ban in ${Math.round(r.firstBanRate * 100)}% of series`
          : `banned in ${Math.round(r.banRate * 100)}% of series, ${Math.round(r.winRate * 100)}% win rate when played`
        : `picked in ${Math.round(r.pickRate * 100)}% of series, ${Math.round(r.winRate * 100)}% win rate (${r.wins}-${r.played - r.wins})`;
    return { teamId, kind, map, confidence: probs[best], rationale };
  };

  const push = (step: PredictedVetoStep) => {
    steps.push(step);
    pool = pool.filter((m) => m !== step.map);
  };

  push(choose(aId, bId, "ban"));
  push(choose(bId, aId, "ban"));
  push(choose(aId, bId, "pick"));
  push(choose(bId, aId, "pick"));
  push(choose(bId, aId, "ban"));
  push(choose(aId, bId, "ban"));
  steps.push({
    teamId: null,
    kind: "decider",
    map: pool[0],
    confidence: 1,
    rationale: "last map remaining",
  });
  return steps;
}
