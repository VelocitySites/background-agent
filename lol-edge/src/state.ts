import { selectGames, type BaselineIndex, type SliceQuery } from "./baseline.ts";
import { impliedProbability, wilsonInterval } from "./odds.ts";
import { valueAtMinute } from "./timeline.ts";
import type {
  EvaluateOptions,
  HistoricalGame,
  PlayerScope,
  StateEdge,
  StateFeature,
  StateReading,
} from "./types.ts";

const DEFAULTS = {
  minSamples: 25,
  priorStrength: 20,
  minEdge: 0.05,
  z: 1.96,
} as const;

const FEATURE_THRESHOLD: Record<StateFeature, number> = {
  cs: 30,
  "gold-diff": 800,
  "kill-diff": 2,
};

const FEATURE_LABEL: Record<StateFeature, string> = {
  cs: "CS",
  "gold-diff": "gold lead",
  "kill-diff": "kill lead",
};

type Step = { scope: PlayerScope; query: SliceQuery };

/**
 * Compare a live lead with this player's own median, then with the odds.
 * The median never includes other players on the same champion.
 */
export function evaluateState(
  index: BaselineIndex,
  reading: StateReading,
  options?: EvaluateOptions & { threshold?: number; minHistory?: number },
): StateEdge {
  const minSamples = options?.minSamples ?? DEFAULTS.minSamples;
  const minHistory = options?.minHistory ?? minSamples;
  const priorStrength = options?.priorStrength ?? DEFAULTS.priorStrength;
  const minEdge = options?.minEdge ?? DEFAULTS.minEdge;
  const z = options?.z ?? DEFAULTS.z;
  const threshold = options?.threshold ?? FEATURE_THRESHOLD[reading.feature];
  const implied = reading.odds == null ? null : impliedProbability(reading.odds);
  const chosen = chooseHistory(index, reading, minHistory);
  const points = chosen.games.flatMap((game) => {
    const value = featureAt(game, reading.feature, reading.gameTimeSec);
    return value == null ? [] : [{ value, won: game.won }];
  });
  const expected = median(points.map((point) => point.value));
  const aheadNow = Number.isFinite(expected) && reading.value - expected >= threshold;
  let ahead = 0;
  let aheadWins = 0;
  if (Number.isFinite(expected)) {
    for (const point of points) {
      if (point.value - expected >= threshold) {
        ahead += 1;
        if (point.won) aheadWins += 1;
      }
    }
  }
  const normal = points.length - ahead;
  const historyWins = points.reduce((sum, point) => sum + (point.won ? 1 : 0), 0);
  const normalWins = historyWins - aheadWins;
  const normalWinRate = normal === 0 ? (points.length === 0 ? 0 : historyWins / points.length) : normalWins / normal;
  const conditionalWinRate = ahead === 0 ? 0 : aheadWins / ahead;
  const shrunkWinRate =
    ahead + priorStrength === 0
      ? normalWinRate
      : (aheadWins + priorStrength * normalWinRate) / (ahead + priorStrength);
  const wilson = wilsonInterval(aheadWins, ahead, z);
  const lead = Number.isFinite(expected) ? reading.value - expected : Number.NaN;
  const edge = implied == null || !aheadNow ? null : shrunkWinRate - implied;
  const label = `${reading.playerId}'s ${FEATURE_LABEL[reading.feature]}`;
  const decision = decide({
    hasHistory: points.length >= minHistory && Number.isFinite(expected),
    aheadNow,
    sampleSize: ahead,
    minSamples,
    wilsonLow: wilson.low,
    normalWinRate,
    implied,
    edge,
    minEdge,
    threshold,
    label,
  });

  return {
    kind: reading.feature,
    scope: chosen.scope,
    playerId: reading.playerId,
    championId: reading.championId,
    gameTimeSec: reading.gameTimeSec,
    value: reading.value,
    expected,
    ahead: lead,
    threshold,
    sampleSize: ahead,
    wins: aheadWins,
    conditionalWinRate,
    normalWinRate,
    shrunkWinRate,
    wilsonLow: wilson.low,
    wilsonHigh: wilson.high,
    impliedProbability: implied,
    edge,
    actionable: decision.actionable,
    reason: decision.reason,
  };
}

function chooseHistory(
  index: BaselineIndex,
  reading: StateReading,
  minHistory: number,
): { scope: PlayerScope; games: HistoricalGame[] } {
  const steps = historyLadder(reading);
  for (const step of steps) {
    const games = selectGames(index, step.query).filter(
      (game) => featureAt(game, reading.feature, reading.gameTimeSec) != null,
    );
    if (games.length >= minHistory) return { scope: step.scope, games };
  }
  const narrowest = steps[0] as Step;
  return {
    scope: narrowest.scope,
    games: selectGames(index, narrowest.query).filter(
      (game) => featureAt(game, reading.feature, reading.gameTimeSec) != null,
    ),
  };
}

function historyLadder(reading: StateReading): Step[] {
  const { playerId, championId, supportChampionId, opponentChampionId } = reading;
  const steps: Step[] = [];
  if (opponentChampionId) {
    steps.push({
      scope: "player-champion-opponent",
      query: { playerId, championId, opponentChampionId },
    });
  }
  if (supportChampionId) {
    steps.push({
      scope: "player-champion-support",
      query: { playerId, championId, supportChampionId },
    });
  }
  steps.push({ scope: "player-champion", query: { playerId, championId } });
  steps.push({ scope: "player", query: { playerId } });
  return steps;
}

function featureAt(game: HistoricalGame, feature: StateFeature, gameTimeSec: number): number | null {
  const series =
    feature === "cs"
      ? game.csByMinute
      : feature === "gold-diff"
        ? game.goldDiffByMinute
        : game.killDiffByMinute;
  if (!series) return null;
  return valueAtMinute(series, gameTimeSec);
}

function decide(input: {
  hasHistory: boolean;
  aheadNow: boolean;
  sampleSize: number;
  minSamples: number;
  wilsonLow: number;
  normalWinRate: number;
  implied: number | null;
  edge: number | null;
  minEdge: number;
  threshold: number;
  label: string;
}): { actionable: boolean; reason: string } {
  if (!input.hasHistory) {
    return {
      actionable: false,
      reason: `Not enough of this player's games to set a normal ${input.label}. Other players are not used.`,
    };
  }
  if (!input.aheadNow) {
    return {
      actionable: false,
      reason: `${input.label} is not at least ${input.threshold} ahead of this player's normal line`,
    };
  }
  if (input.sampleSize < input.minSamples) {
    return {
      actionable: false,
      reason: `Only ${input.sampleSize} of this player's games were this far ahead; ${input.minSamples} are required`,
    };
  }
  if (input.implied == null || input.edge == null) {
    const actionable = input.wilsonLow > input.normalWinRate;
    return {
      actionable,
      reason: actionable
        ? `${input.label} has won reliably more often than this player's normal games`
        : `${input.label} is not reliably better than this player's normal games`,
    };
  }
  const clears = input.wilsonLow > input.implied && input.edge >= input.minEdge;
  return {
    actionable: clears,
    reason: clears
      ? `${input.label} has historically won more often than the offered odds imply`
      : `${input.label} does not clear the offered odds`,
  };
}

function median(values: readonly number[]): number {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? Number.NaN;
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}
