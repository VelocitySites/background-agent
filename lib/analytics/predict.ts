import { dataset, getTeam, teamPlayers } from "@/lib/data";
import type { MapName } from "@/lib/types";
import { headToHead, h2hMapShift, type H2HSummary } from "./h2h";
import { playerLines, playerProfile, type PlayerProfile } from "./players";
import { computeTrend, formAdjustment, playerRatingTrend, type Trend } from "./trends";
import { predictVeto, teamVetoProfile, type PredictedVetoStep } from "./veto";

export interface ExpectedLine {
  playerId: string;
  nickname: string;
  role: string;
  expRating: number;
  expKills: number;
  expAdr: number;
  expHsPct: number;
  expTtkMs: number;
  formAdj: number;
}

export interface MapPrediction {
  map: MapName;
  pickedBy: string | null;
  /** P(team A wins this map). */
  pWinA: number;
  linesA: ExpectedLine[];
  linesB: ExpectedLine[];
}

export interface SeriesPrediction {
  teamAId: string;
  teamBId: string;
  veto: PredictedVetoStep[];
  maps: MapPrediction[];
  pSeriesA: number;
  p20: number;
  p21: number;
  p12: number;
  p02: number;
}

const EXPECTED_ROUNDS = 22;

function logistic(x: number) {
  return 1 / (1 + Math.exp(-x));
}

interface TeamCtx {
  id: string;
  profiles: Map<string, PlayerProfile>;
  trends: Map<string, Trend>;
  veto: ReturnType<typeof teamVetoProfile>;
}

function buildTeamCtx(teamId: string): TeamCtx {
  const players = teamPlayers(teamId);
  return {
    id: teamId,
    profiles: new Map(players.map((p) => [p.id, playerProfile(p.id)])),
    trends: new Map(players.map((p) => [p.id, playerRatingTrend(p.id)])),
    veto: teamVetoProfile(teamId),
  };
}

/** Avg current-form team rating on a map (per-map stats shrunk to overall). */
function teamMapRating(ctx: TeamCtx, map: MapName): number {
  let sum = 0;
  let n = 0;
  for (const [pid, prof] of ctx.profiles) {
    const pm = prof.perMap.find((m) => m.map === map);
    const played = pm?.mapsPlayed ?? 0;
    const w = played / (played + 4);
    const base = (pm?.rating ?? prof.overall.rating) * w + prof.overall.rating * (1 - w);
    sum += base + formAdjustment(ctx.trends.get(pid)!);
    n++;
  }
  return n > 0 ? sum / n : 1;
}

function expectedLines(ctx: TeamCtx, map: MapName): ExpectedLine[] {
  return teamPlayers(ctx.id).map((p) => {
    const prof = ctx.profiles.get(p.id)!;
    const pm = prof.perMap.find((m) => m.map === map);
    const played = pm?.mapsPlayed ?? 0;
    const w = played / (played + 4);
    const blend = <K extends "rating" | "adr" | "hsPct" | "ttkMs">(key: K) =>
      (pm ? pm[key] * w : 0) + prof.overall[key] * (pm ? 1 - w : 1);
    const fAdj = formAdjustment(ctx.trends.get(p.id)!);
    const expRating = blend("rating") + fAdj;
    // Map rating to kills-per-round the same way the aggregate data implies.
    const kpr = prof.overall.mapsPlayed > 0
      ? prof.overall.kills /
        Math.max(1, prof.overall.mapsPlayed * EXPECTED_ROUNDS) *
        (expRating / Math.max(prof.overall.rating, 0.4))
      : 0.65;
    return {
      playerId: p.id,
      nickname: p.nickname,
      role: p.role,
      expRating,
      expKills: kpr * EXPECTED_ROUNDS,
      expAdr: blend("adr") * (1 + fAdj * 0.4),
      expHsPct: blend("hsPct"),
      expTtkMs: blend("ttkMs") * (1 - fAdj * 0.12),
      formAdj: fAdj,
    };
  });
}

export function mapWinProbability(a: TeamCtx, b: TeamCtx, map: MapName, h2h?: H2HSummary): number {
  const histA = a.veto.maps[map].strength;
  const histB = b.veto.maps[map].strength;
  const ratingA = teamMapRating(a, map);
  const ratingB = teamMapRating(b, map);
  const summary = h2h ?? headToHead(a.id, b.id);
  const x = (histA - histB) * 3.2 + (ratingA - ratingB) * 3.8 + h2hMapShift(summary, map);
  return logistic(x);
}

export function predictSeries(teamAId: string, teamBId: string): SeriesPrediction {
  getTeam(teamAId);
  getTeam(teamBId);
  const a = buildTeamCtx(teamAId);
  const b = buildTeamCtx(teamBId);
  const h2h = headToHead(teamAId, teamBId);
  const veto = predictVeto(teamAId, teamBId);
  const playedSteps = veto.filter((v) => v.kind === "pick" || v.kind === "decider");

  const maps: MapPrediction[] = playedSteps.map((step) => ({
    map: step.map,
    pickedBy: step.kind === "pick" ? step.teamId : null,
    pWinA: mapWinProbability(a, b, step.map, h2h),
    linesA: expectedLines(a, step.map),
    linesB: expectedLines(b, step.map),
  }));

  const [p1, p2, p3] = maps.map((m) => m.pWinA);
  const p20 = p1 * p2;
  const p21 = p1 * (1 - p2) * p3 + (1 - p1) * p2 * p3;
  const p12 = p1 * (1 - p2) * (1 - p3) + (1 - p1) * p2 * (1 - p3);
  const p02 = (1 - p1) * (1 - p2);

  return {
    teamAId,
    teamBId,
    veto,
    maps,
    pSeriesA: p20 + p21,
    p20,
    p21,
    p12,
    p02,
  };
}

export { buildTeamCtx, teamMapRating };
export type { TeamCtx };

/** Convenience: top movers across the whole dataset (for the overview page). */
export interface Mover {
  playerId: string;
  nickname: string;
  teamId: string;
  slopePer30d: number;
  recentAvg: number;
  direction: "up" | "down" | "flat";
}

export function topMovers(limit = 6): { rising: Mover[]; falling: Mover[] } {
  const movers: Mover[] = dataset.players.map((p) => {
    const t = playerRatingTrend(p.id);
    return {
      playerId: p.id,
      nickname: p.nickname,
      teamId: p.teamId,
      slopePer30d: t.slopePer30d,
      recentAvg: t.recentAvg,
      direction: t.direction,
    };
  });
  const rising = [...movers].sort((x, y) => y.slopePer30d - x.slopePer30d).slice(0, limit);
  const falling = [...movers].sort((x, y) => x.slopePer30d - y.slopePer30d).slice(0, limit);
  return { rising, falling };
}

/** Recency-weighted league-wide map meta (for the maps page). */
export function mapMeta(map: MapName) {
  let picks = 0;
  let bans = 0;
  let played = 0;
  for (const s of dataset.series) {
    for (const v of s.veto) {
      if (v.map !== map) continue;
      if (v.kind === "ban") bans++;
      if (v.kind === "pick") picks++;
    }
    for (const m of s.maps) if (m.map === map) played++;
  }
  return { map, picks, bans, played };
}

// re-export used by pages
export { computeTrend, playerLines };
