import { selectGames, type BaselineIndex, type SliceQuery } from "./baseline.ts";
import { impliedProbability, wilsonInterval } from "./odds.ts";
import type { EvaluateOptions, HistoricalGame, PlayerEdge, PlayerScope, PlayerSituation } from "./types.ts";

const DEFAULTS = {
  minSamples: 25,
  priorStrength: 20,
  minEdge: 0.05,
  z: 1.96,
} as const;

type Step = {
  scope: PlayerScope;
  query: SliceQuery;
  priorQuery: SliceQuery | null;
};

/**
 * Price this player's own win rate against the offered odds.
 * The sample is the narrowest player slice with enough games: matchup, then
 * support, then this champion, then the player across champions. Other
 * players on the same champion are reported as context and are never the bet.
 */
export function evaluatePlayerEdge(
  index: BaselineIndex,
  situation: PlayerSituation,
  options?: EvaluateOptions,
): PlayerEdge {
  const minSamples = options?.minSamples ?? DEFAULTS.minSamples;
  const priorStrength = options?.priorStrength ?? DEFAULTS.priorStrength;
  const minEdge = options?.minEdge ?? DEFAULTS.minEdge;
  const z = options?.z ?? DEFAULTS.z;
  const implied = situation.odds == null ? null : impliedProbability(situation.odds);
  const ladder = scopeLadder(situation);
  const chosen = firstReliable(index, ladder, minSamples) ?? {
    step: ladder[0] as Step,
    games: selectGames(index, (ladder[0] as Step).query),
  };
  const wins = countWins(chosen.games);
  const n = chosen.games.length;
  const priorWins = chosen.step.priorQuery
    ? countWins(selectGames(index, chosen.step.priorQuery))
    : 0;
  const priorN = chosen.step.priorQuery ? selectGames(index, chosen.step.priorQuery).length : 0;
  const priorWinRate = priorN === 0 ? 0.5 : priorWins / priorN;
  const conditionalWinRate = n === 0 ? 0 : wins / n;
  const shrunkWinRate =
    n + priorStrength === 0
      ? priorWinRate
      : (wins + priorStrength * priorWinRate) / (n + priorStrength);
  const wilson = wilsonInterval(wins, n, z);
  const championPublic = selectGames(index, {
    championId: situation.championId,
    excludePlayerId: situation.playerId,
  });
  const championPublicGames = championPublic.length;
  const championPublicWinRate =
    championPublicGames === 0 ? null : countWins(championPublic) / championPublicGames;
  const playerLift =
    championPublicWinRate == null ? null : shrunkWinRate - championPublicWinRate;
  const edge = implied == null ? null : shrunkWinRate - implied;
  const label = scopeLabel(chosen.step.scope, situation);
  const priced = priceDecision({
    n,
    minSamples,
    wilsonLow: wilson.low,
    implied,
    edge,
    minEdge,
    priorWinRate,
    championPublicWinRate,
  });

  return {
    kind: "player",
    scope: chosen.step.scope,
    playerId: situation.playerId,
    championId: situation.championId,
    supportChampionId: situation.supportChampionId ?? null,
    opponentChampionId: situation.opponentChampionId ?? null,
    sampleSize: n,
    wins,
    conditionalWinRate,
    shrunkWinRate,
    wilsonLow: wilson.low,
    wilsonHigh: wilson.high,
    priorWinRate,
    championPublicWinRate,
    championPublicGames,
    playerLift,
    impliedProbability: implied,
    edge: priced.trusted ? edge : null,
    actionable: priced.actionable,
    reason: reasonFor(label, situation.championId, n, minSamples, priced, championPublicWinRate),
  };
}

/** Players whose own champion record beats what other players do on that champion. */
export function discoverPlayerEdges(
  index: BaselineIndex,
  options?: EvaluateOptions,
): PlayerEdge[] {
  const minSamples = options?.minSamples ?? DEFAULTS.minSamples;
  const seen = new Set<string>();
  const found: PlayerEdge[] = [];
  for (const game of index.all) {
    const playerId = game.cohort.playerId;
    const championId = game.cohort.championId;
    const key = `${playerId}\u0000${championId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const publicGames = selectGames(index, { championId, excludePlayerId: playerId });
    if (publicGames.length < minSamples) continue;
    const publicRate = countWins(publicGames) / publicGames.length;
    if (!(publicRate > 0 && publicRate < 1)) continue;
    const edge = evaluatePlayerEdge(
      index,
      { playerId, championId, odds: { decimal: 1 / publicRate } },
      options,
    );
    if (edge.scope === "player-champion" && edge.actionable) found.push(edge);
  }
  found.sort((a, b) => (b.edge ?? 0) - (a.edge ?? 0));
  return found;
}

function scopeLadder(situation: PlayerSituation): Step[] {
  const { playerId, championId, supportChampionId, opponentChampionId } = situation;
  const steps: Step[] = [];
  if (opponentChampionId) {
    steps.push({
      scope: "player-champion-opponent",
      query: { playerId, championId, opponentChampionId },
      priorQuery: { playerId, championId },
    });
  }
  if (supportChampionId) {
    steps.push({
      scope: "player-champion-support",
      query: { playerId, championId, supportChampionId },
      priorQuery: { playerId, championId },
    });
  }
  steps.push({
    scope: "player-champion",
    query: { playerId, championId },
    priorQuery: { playerId },
  });
  steps.push({
    scope: "player",
    query: { playerId },
    priorQuery: null,
  });
  return steps;
}

function firstReliable(
  index: BaselineIndex,
  ladder: Step[],
  minSamples: number,
): { step: Step; games: HistoricalGame[] } | null {
  for (const step of ladder) {
    const games = selectGames(index, step.query);
    if (games.length >= minSamples) return { step, games };
  }
  return null;
}

function priceDecision(input: {
  n: number;
  minSamples: number;
  wilsonLow: number;
  implied: number | null;
  edge: number | null;
  minEdge: number;
  priorWinRate: number;
  championPublicWinRate: number | null;
}): { actionable: boolean; trusted: boolean; clearance: "odds" | "context" | "short" | "thin" } {
  if (input.n < input.minSamples) return { actionable: false, trusted: false, clearance: "thin" };
  if (input.implied != null && input.edge != null) {
    const actionable = input.wilsonLow > input.implied && input.edge >= input.minEdge;
    return { actionable, trusted: true, clearance: actionable ? "odds" : "short" };
  }
  const beatsPrior = input.wilsonLow > input.priorWinRate;
  const beatsPublic =
    input.championPublicWinRate == null || input.wilsonLow > input.championPublicWinRate;
  const actionable = beatsPrior && beatsPublic;
  return { actionable, trusted: true, clearance: actionable ? "context" : "short" };
}

function reasonFor(
  label: string,
  championId: string,
  n: number,
  minSamples: number,
  priced: { clearance: "odds" | "context" | "short" | "thin" },
  championPublicWinRate: number | null,
): string {
  const publicText =
    championPublicWinRate == null
      ? ""
      : ` Other players on ${championId} win ${percent(championPublicWinRate)}.`;
  if (priced.clearance === "thin") {
    return `Only ${n} games for ${label}. A champion-wide rate is not used as the bet; ${minSamples} player games are required.`;
  }
  if (priced.clearance === "odds") {
    return `${label} beats the offered odds.${publicText}`;
  }
  if (priced.clearance === "context") {
    return `${label} beats both this player's baseline and other players on ${championId}.`;
  }
  return `${label} does not beat the offered price.${publicText}`;
}

function scopeLabel(scope: PlayerScope, situation: PlayerSituation): string {
  const player = situation.playerId;
  const champion = situation.championId;
  if (scope === "player-champion-opponent") {
    return `${player} on ${champion} against ${situation.opponentChampionId}`;
  }
  if (scope === "player-champion-support") {
    return `${player} on ${champion} with ${situation.supportChampionId}`;
  }
  if (scope === "player-champion") return `${player} on ${champion}`;
  return `${player} across champions`;
}

function countWins(games: readonly HistoricalGame[]): number {
  let wins = 0;
  for (const game of games) if (game.won) wins += 1;
  return wins;
}

function percent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}
