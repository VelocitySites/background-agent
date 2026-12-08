import type { CohortKey, HistoricalGame } from "./types.ts";

export type BaselineIndex = {
  byCohort: Map<string, HistoricalGame[]>;
};

export function cohortId(cohort: CohortKey): string {
  return `${cohort.playerId}\u0000${cohort.championId}\u0000${cohort.supportChampionId}`;
}

export function buildBaselines(games: readonly HistoricalGame[]): BaselineIndex {
  const byCohort = new Map<string, HistoricalGame[]>();
  for (const game of games) {
    validateGame(game);
    const id = cohortId(game.cohort);
    const bucket = byCohort.get(id);
    if (bucket) bucket.push(game);
    else byCohort.set(id, [game]);
  }
  return { byCohort };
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
}
