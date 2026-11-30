/**
 * Synergy / spillover analysis: condition on one player running hot or cold
 * (performing above/below their own baseline) and measure what happens to
 * everyone else on the server in those same maps.
 *
 * All figures are descriptive correlations over the tracked window, computed
 * from match-level records. A teammate lift mixes real synergy (trades opened,
 * space created) with shared causes (a good team day); opponent suppression is
 * partly mechanical (a hot player takes duels others would lose anyway). The
 * UI copy says so.
 */
import { dataset, getPlayer, getTeam, seriesForPlayer } from "@/lib/data";
import type { MapName } from "@/lib/types";

/** Rating delta vs own baseline that counts as a hot (or, negated, cold) map. */
export const HOT_THRESHOLD = 0.12;
const MIN_SPLIT_MAPS = 4;

interface Observation {
  map: MapName;
  won: boolean;
  /** Own rating delta vs own baseline. */
  dRating: number;
  dTtkMs: number;
  dTtfsMs: number;
  dHsPct: number;
  /** teammateId -> their rating delta vs THEIR baseline this map. */
  teammates: Map<string, number>;
  /** Avg of opposing players' rating deltas vs their own baselines. */
  oppDelta: number;
}

const baselineCache = new Map<string, { rating: number; ttkMs: number; ttfsMs: number; hsPct: number }>();

function baseline(playerId: string) {
  let b = baselineCache.get(playerId);
  if (b) return b;
  let rating = 0, ttk = 0, ttfs = 0, kills = 0, hs = 0, n = 0;
  for (const s of seriesForPlayer(playerId)) {
    for (const m of s.maps) {
      const l = m.lines.find((x) => x.playerId === playerId);
      if (!l) continue;
      rating += l.rating;
      ttk += l.ttkMs;
      ttfs += l.ttfsMs;
      kills += l.kills;
      hs += l.headshots;
      n++;
    }
  }
  b = {
    rating: n > 0 ? rating / n : 1,
    ttkMs: n > 0 ? ttk / n : 500,
    ttfsMs: n > 0 ? ttfs / n : 15000,
    hsPct: kills > 0 ? hs / kills : 0.45,
  };
  baselineCache.set(playerId, b);
  return b;
}

function observations(playerId: string): Observation[] {
  const player = getPlayer(playerId);
  const own = baseline(playerId);
  const out: Observation[] = [];
  for (const s of seriesForPlayer(playerId)) {
    for (const m of s.maps) {
      const mine = m.lines.find((l) => l.playerId === playerId);
      if (!mine) continue;
      const teammates = new Map<string, number>();
      let oppSum = 0;
      let oppN = 0;
      for (const l of m.lines) {
        if (l.playerId === playerId) continue;
        const theirs = baseline(l.playerId);
        const d = l.rating - theirs.rating;
        if (getPlayer(l.playerId).teamId === player.teamId) teammates.set(l.playerId, d);
        else {
          oppSum += d;
          oppN++;
        }
      }
      out.push({
        map: m.map,
        won: m.winnerId === player.teamId,
        dRating: mine.rating - own.rating,
        dTtkMs: mine.ttkMs - own.ttkMs,
        dTtfsMs: mine.ttfsMs - own.ttfsMs,
        dHsPct: (mine.kills > 0 ? mine.headshots / mine.kills : own.hsPct) - own.hsPct,
        teammates,
        oppDelta: oppN > 0 ? oppSum / oppN : 0,
      });
    }
  }
  return out;
}

export interface TeammateLift {
  playerId: string;
  nickname: string;
  /** Teammate's avg rating delta vs their own baseline in hot/cold maps. */
  liftWhenHot: number;
  liftWhenCold: number;
  mapsTogether: number;
}

export interface PlayerImpact {
  playerId: string;
  nickname: string;
  baselineRating: number;
  totalMaps: number;
  hotMaps: number;
  coldMaps: number;
  winRateOverall: number;
  winRateHot: number;
  winRateCold: number;
  /** What a hot map looks like for this player, on average. */
  hotSignature: { dRating: number; dTtkMs: number; dTtfsMs: number; dHsPct: number };
  teammates: TeammateLift[];
  /** Avg opposing-player rating delta vs their own baselines. */
  oppDeltaWhenHot: number;
  oppDeltaWhenCold: number;
  /** False when hot/cold splits are too thin to read (< MIN_SPLIT_MAPS). */
  reliable: boolean;
}

function mean(xs: number[]): number {
  return xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function playerImpact(playerId: string): PlayerImpact {
  const player = getPlayer(playerId);
  const obs = observations(playerId);
  const hot = obs.filter((o) => o.dRating >= HOT_THRESHOLD);
  const cold = obs.filter((o) => o.dRating <= -HOT_THRESHOLD);

  const teammateIds = getTeam(player.teamId).playerIds.filter((id) => id !== playerId);
  const teammates: TeammateLift[] = teammateIds.map((id) => {
    const inHot = hot.filter((o) => o.teammates.has(id)).map((o) => o.teammates.get(id)!);
    const inCold = cold.filter((o) => o.teammates.has(id)).map((o) => o.teammates.get(id)!);
    return {
      playerId: id,
      nickname: getPlayer(id).nickname,
      liftWhenHot: mean(inHot),
      liftWhenCold: mean(inCold),
      mapsTogether: inHot.length + inCold.length,
    };
  });

  return {
    playerId,
    nickname: player.nickname,
    baselineRating: baseline(playerId).rating,
    totalMaps: obs.length,
    hotMaps: hot.length,
    coldMaps: cold.length,
    winRateOverall: mean(obs.map((o) => (o.won ? 1 : 0))),
    winRateHot: mean(hot.map((o) => (o.won ? 1 : 0))),
    winRateCold: mean(cold.map((o) => (o.won ? 1 : 0))),
    hotSignature: {
      dRating: mean(hot.map((o) => o.dRating)),
      dTtkMs: mean(hot.map((o) => o.dTtkMs)),
      dTtfsMs: mean(hot.map((o) => o.dTtfsMs)),
      dHsPct: mean(hot.map((o) => o.dHsPct)),
    },
    teammates,
    oppDeltaWhenHot: mean(hot.map((o) => o.oppDelta)),
    oppDeltaWhenCold: mean(cold.map((o) => o.oppDelta)),
    reliable: hot.length >= MIN_SPLIT_MAPS && cold.length >= MIN_SPLIT_MAPS,
  };
}

/** Full 5x5 synergy picture for a team: one PlayerImpact per roster member. */
export function teamSynergy(teamId: string): PlayerImpact[] {
  return getTeam(teamId).playerIds.map(playerImpact);
}

/** League-wide: biggest team-level win-rate swings between hot and cold. */
export function biggestSwings(limit = 8) {
  return dataset.players
    .map((p) => playerImpact(p.id))
    .filter((i) => i.reliable)
    .map((i) => ({ ...i, swing: i.winRateHot - i.winRateCold }))
    .sort((a, b) => b.swing - a.swing)
    .slice(0, limit);
}
