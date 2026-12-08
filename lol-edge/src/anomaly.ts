import { gamesFor, type BaselineIndex } from "./baseline.ts";
import { impliedProbability, wilsonInterval } from "./odds.ts";
import { csAtMinute } from "./timeline.ts";
import type {
  Discovery,
  EdgeSignal,
  EvaluateOptions,
  HistoricalGame,
  LiveSnapshot,
} from "./types.ts";

const DEFAULTS = {
  csThreshold: 30,
  minSamples: 25,
  priorStrength: 20,
  minEdge: 0.05,
  z: 1.96,
} as const;

type ResolvedOptions = {
  csThreshold: number;
  minSamples: number;
  priorStrength: number;
  minEdge: number;
  z: number;
};

type PacePoint = { cs: number; won: boolean };

export function evaluateLiveSnapshot(
  index: BaselineIndex,
  snapshot: LiveSnapshot,
  options?: EvaluateOptions,
): EdgeSignal {
  const resolved = resolveOptions(options);
  if (!Number.isFinite(snapshot.cs) || snapshot.cs < 0) {
    throw new Error("Live CS must be a finite number of at least 0");
  }
  if (!Number.isFinite(snapshot.gameTimeSec) || snapshot.gameTimeSec < 0) {
    throw new Error("Live game time must be a finite number of at least 0");
  }

  const history = gamesFor(index, snapshot.cohort);
  const split = splitPace(history, snapshot.gameTimeSec, resolved.csThreshold);
  const implied =
    snapshot.odds == null ? null : impliedProbability(snapshot.odds);
  const rates = rateSummary(split, resolved);
  const csAhead = snapshot.cs - split.expectedCs;
  const aheadNow = Number.isFinite(csAhead) && csAhead >= resolved.csThreshold;
  const edge =
    implied == null || !aheadNow ? null : rates.shrunkWinRate - implied;
  const { actionable, reason } = decide({
    hasHistory: split.points.length > 0 && Number.isFinite(split.expectedCs),
    aheadNow,
    threshold: resolved.csThreshold,
    sampleSize: split.ahead,
    wilsonLow: rates.wilsonLow,
    normalWinRate: rates.normalWinRate,
    implied,
    edge,
    minSamples: resolved.minSamples,
    minEdge: resolved.minEdge,
  });

  return {
    cohort: snapshot.cohort,
    gameTimeSec: snapshot.gameTimeSec,
    cs: snapshot.cs,
    expectedCs: split.expectedCs,
    csAhead,
    threshold: resolved.csThreshold,
    historyGames: split.points.length,
    sampleSize: split.ahead,
    wins: split.aheadWins,
    conditionalWinRate: rates.conditionalWinRate,
    normalWinRate: rates.normalWinRate,
    shrunkWinRate: rates.shrunkWinRate,
    wilsonLow: rates.wilsonLow,
    wilsonHigh: rates.wilsonHigh,
    baseWinRate: rates.baseWinRate,
    impliedProbability: implied,
    edge,
    actionable,
    reason,
  };
}

/** Look through history for cohorts whose fast-pace games win more than their normal pace. */
export function discoverEdges(
  index: BaselineIndex,
  minute: number,
  options?: EvaluateOptions,
): Discovery[] {
  if (!Number.isInteger(minute) || minute < 0) {
    throw new Error("Discovery minute must be a whole number of at least 0");
  }
  const resolved = resolveOptions(options);
  const found: Discovery[] = [];
  for (const games of index.byCohort.values()) {
    const cohort = games[0]?.cohort;
    if (!cohort) continue;
    const split = splitPace(games, minute * 60, resolved.csThreshold);
    const rates = rateSummary(split, resolved);
    const lift = rates.shrunkWinRate - rates.normalWinRate;
    const actionable =
      split.points.length > 0 &&
      split.ahead >= resolved.minSamples &&
      rates.wilsonLow > rates.normalWinRate;
    found.push({
      cohort,
      minute,
      expectedCs: split.expectedCs,
      historyGames: split.points.length,
      sampleSize: split.ahead,
      wins: split.aheadWins,
      conditionalWinRate: rates.conditionalWinRate,
      normalWinRate: rates.normalWinRate,
      shrunkWinRate: rates.shrunkWinRate,
      wilsonLow: rates.wilsonLow,
      wilsonHigh: rates.wilsonHigh,
      baseWinRate: rates.baseWinRate,
      lift,
      actionable,
    });
  }
  found.sort((a, b) => b.lift - a.lift);
  return found;
}

function splitPace(games: readonly HistoricalGame[], gameTimeSec: number, threshold: number) {
  const points: PacePoint[] = [];
  for (const game of games) {
    const cs = csAtMinute(game.csByMinute, gameTimeSec);
    if (cs == null) continue;
    points.push({ cs, won: game.won });
  }
  const expectedCs = median(points.map((point) => point.cs));
  let ahead = 0;
  let aheadWins = 0;
  if (Number.isFinite(expectedCs)) {
    for (const point of points) {
      if (point.cs - expectedCs >= threshold) {
        ahead += 1;
        if (point.won) aheadWins += 1;
      }
    }
  }
  return { points, expectedCs, ahead, aheadWins };
}

function rateSummary(
  split: { points: PacePoint[]; ahead: number; aheadWins: number },
  options: ResolvedOptions,
) {
  const history = split.points.length;
  const historyWins = split.points.reduce((sum, point) => sum + (point.won ? 1 : 0), 0);
  const normal = history - split.ahead;
  const normalWins = historyWins - split.aheadWins;
  const conditionalWinRate = split.ahead === 0 ? 0 : split.aheadWins / split.ahead;
  const normalWinRate = normal === 0 ? (history === 0 ? 0 : historyWins / history) : normalWins / normal;
  const baseWinRate = history === 0 ? 0 : historyWins / history;
  const shrunkWinRate =
    split.ahead + options.priorStrength === 0
      ? normalWinRate
      : (split.aheadWins + options.priorStrength * normalWinRate) /
        (split.ahead + options.priorStrength);
  const wilson = wilsonInterval(split.aheadWins, split.ahead, options.z);
  return {
    conditionalWinRate,
    normalWinRate,
    shrunkWinRate,
    wilsonLow: wilson.low,
    wilsonHigh: wilson.high,
    baseWinRate,
  };
}

function decide(input: {
  hasHistory: boolean;
  aheadNow: boolean;
  threshold: number;
  sampleSize: number;
  wilsonLow: number;
  normalWinRate: number;
  implied: number | null;
  edge: number | null;
  minSamples: number;
  minEdge: number;
}): { actionable: boolean; reason: string } {
  if (!input.hasHistory) {
    return { actionable: false, reason: "No historical games for this player, champion, and support at this time" };
  }
  if (!input.aheadNow) {
    return {
      actionable: false,
      reason: `CS is not at least ${input.threshold} ahead of this cohort's normal pace`,
    };
  }
  if (input.sampleSize < input.minSamples) {
    return {
      actionable: false,
      reason: `Only ${input.sampleSize} historical games were this far ahead; ${input.minSamples} are required`,
    };
  }
  if (input.implied == null || input.edge == null) {
    const actionable = input.wilsonLow > input.normalWinRate;
    return {
      actionable,
      reason: actionable
        ? "Fast pace has won reliably more often than this cohort's normal pace"
        : "Fast pace is not reliably better than this cohort's normal pace",
    };
  }
  const clearsOdds = input.wilsonLow > input.implied && input.edge >= input.minEdge;
  return {
    actionable: clearsOdds,
    reason: clearsOdds
      ? "Fast pace has historically won more often than the offered odds imply"
      : "Fast pace does not clear the offered odds after sample-size shrinkage",
  };
}

function resolveOptions(options?: EvaluateOptions): ResolvedOptions {
  return {
    csThreshold: options?.csThreshold ?? DEFAULTS.csThreshold,
    minSamples: options?.minSamples ?? DEFAULTS.minSamples,
    priorStrength: options?.priorStrength ?? DEFAULTS.priorStrength,
    minEdge: options?.minEdge ?? DEFAULTS.minEdge,
    z: options?.z ?? DEFAULTS.z,
  };
}

function median(values: readonly number[]): number {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? Number.NaN;
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}
