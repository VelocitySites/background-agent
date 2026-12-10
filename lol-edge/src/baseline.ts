import type { CohortKey, HistoricalGame } from "./types.ts";

export type BaselineIndex = {
  byCohort: Map<string, HistoricalGame[]>;
  all: HistoricalGame[];
};

export type SliceQuery = {
  playerId?: string;
  championId?: string;
  supportChampionId?: string;
  opponentChampionId?: string;
  excludePlayerId?: string;
};

export function cohortId(cohort: CohortKey): string {
  return `${cohort.playerId}\u0000${cohort.championId}\u0000${cohort.supportChampionId}`;
}

export function buildBaselines(games: readonly HistoricalGame[]): BaselineIndex {
  const byCohort = new Map<string, HistoricalGame[]>();
  const all: HistoricalGame[] = [];
  for (const game of games) {
    validateGame(game);
    all.push(game);
    const id = cohortId(game.cohort);
    const bucket = byCohort.get(id);
    if (bucket) bucket.push(game);
    else byCohort.set(id, [game]);
  }
  return { byCohort, all };
}

export function selectGames(index: BaselineIndex, query: SliceQuery): HistoricalGame[] {
  return index.all.filter((game) => matchesSlice(game, query));
}

function matchesSlice(game: HistoricalGame, query: SliceQuery): boolean {
  if (query.playerId != null && game.cohort.playerId !== query.playerId) return false;
  if (query.excludePlayerId != null && game.cohort.playerId === query.excludePlayerId) return false;
  if (query.championId != null && game.cohort.championId !== query.championId) return false;
  if (query.supportChampionId != null && game.cohort.supportChampionId !== query.supportChampionId) {
    return false;
  }
  if (query.opponentChampionId != null && game.opponentChampionId !== query.opponentChampionId) {
    return false;
  }
  return true;
}

export function gamesFor(index: BaselineIndex, cohort: CohortKey): HistoricalGame[] {
  return index.byCohort.get(cohortId(cohort)) ?? [];
}

function validateGame(game: HistoricalGame): void {
  const { cohort } = game;
  if (!game.matchId || !cohort.playerId || !cohort.championId || !cohort.supportChampionId) {
    throw new Error("A historical game needs a match id, player, champion, and support");
  }
  if (!game.csByMinute.length) {
    throw new Error(`Match ${game.matchId} has no CS timeline`);
  }
  for (const cs of game.csByMinute) {
    if (typeof cs !== "number") continue;
    if (!Number.isFinite(cs) || cs < 0) {
      throw new Error(`Match ${game.matchId} has invalid CS`);
    }
  }
  validateSeries(game.matchId, game.goldDiffByMinute, "gold diff");
  validateSeries(game.matchId, game.killDiffByMinute, "kill diff");
}

function validateSeries(matchId: string, series: readonly number[] | undefined, label: string): void {
  if (!series) return;
  for (const value of series) {
    if (typeof value !== "number") continue;
    if (!Number.isFinite(value)) {
      throw new Error(`Match ${matchId} has invalid ${label}`);
    }
  }
}
