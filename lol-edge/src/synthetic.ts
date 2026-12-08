import type { CohortKey, HistoricalGame, LiveSnapshot } from "./types.ts";

export const AZIR_RAKAN: CohortKey = {
  playerId: "hide-on-bush",
  championId: "Azir",
  supportChampionId: "Rakan",
};

export const AZIR_NAUTILUS: CohortKey = {
  playerId: "hide-on-bush",
  championId: "Azir",
  supportChampionId: "Nautilus",
};

/**
 * Planted history for one player on Azir.
 * With Rakan, 80 games sit at 90 CS by 10:00 and win 38 of them.
 * Forty games at 130 CS win 36 of them (90%).
 * With Nautilus, the same 130 CS is this pair's normal pace and wins half the time.
 */
export function plantedHistory(): HistoricalGame[] {
  const games: HistoricalGame[] = [];
  for (let i = 0; i < 80; i += 1) {
    games.push(game(AZIR_RAKAN, `rakan-normal-${i}`, 90, i < 38));
  }
  for (let i = 0; i < 40; i += 1) {
    games.push(game(AZIR_RAKAN, `rakan-fast-${i}`, 130, i < 36));
  }
  for (let i = 0; i < 40; i += 1) {
    games.push(game(AZIR_NAUTILUS, `nautilus-${i}`, 130, i < 20));
  }
  return games;
}

export function fastSnapshot(odds?: LiveSnapshot["odds"]): LiveSnapshot {
  return {
    cohort: AZIR_RAKAN,
    gameTimeSec: 600,
    cs: 130,
    odds,
  };
}

export function normalSnapshot(odds?: LiveSnapshot["odds"]): LiveSnapshot {
  return {
    cohort: AZIR_RAKAN,
    gameTimeSec: 600,
    cs: 90,
    odds,
  };
}

/**
 * Hide wins on Azir against a field of other Azir players who do not.
 * Fifty of Hide's Azir games are into Orianna (45 wins). Thirty are into Syndra (9 wins).
 * Forty more Hide games are on Orianna and split evenly, so his Azir record is not his whole career.
 * Chovy and a field account are ordinary Azir players.
 */
export function playerMarketHistory(): HistoricalGame[] {
  return [
    ...repeat("hide-on-bush", "Azir", "Rakan", "Orianna", "hide-azir-field", 50, 45),
    ...repeat("hide-on-bush", "Azir", "Rakan", "Syndra", "hide-azir-syndra", 30, 9),
    ...repeat("hide-on-bush", "Orianna", "Thresh", "Syndra", "hide-orianna", 40, 20),
    ...repeat("chovy", "Azir", "Rakan", "Orianna", "chovy-azir", 40, 20),
    ...repeat("chovy", "Orianna", "Thresh", "Syndra", "chovy-orianna", 40, 20),
    ...repeat("azir-field", "Azir", "Rakan", "Orianna", "field-azir", 100, 50),
  ];
}

/** Hide's own gold path. A second Azir player is ahead in gold and does not win more. */
export function goldLeadHistory(): HistoricalGame[] {
  return [
    ...leadGames("hide-on-bush", "gold", 0, "hide-gold-even", 40, 20),
    ...leadGames("hide-on-bush", "gold", 2000, "hide-gold-ahead", 30, 27),
    ...leadGames("azir-field", "gold", 2000, "field-gold", 40, 20),
  ];
}

/** Hide's own kill path, separate from the gold sample. */
export function killLeadHistory(): HistoricalGame[] {
  return [
    ...leadGames("hide-on-bush", "kills", 0, "hide-kills-even", 40, 20),
    ...leadGames("hide-on-bush", "kills", 4, "hide-kills-ahead", 30, 27),
  ];
}

function repeat(
  playerId: string,
  championId: string,
  supportChampionId: string,
  opponentChampionId: string,
  matchPrefix: string,
  count: number,
  wins: number,
): HistoricalGame[] {
  return Array.from({ length: count }, (_, index) => ({
    matchId: `${matchPrefix}-${index}`,
    cohort: { playerId, championId, supportChampionId },
    opponentChampionId,
    won: index < wins,
    csByMinute: [0],
  }));
}

function leadGames(
  playerId: string,
  kind: "gold" | "kills",
  leadAt10: number,
  matchPrefix: string,
  count: number,
  wins: number,
): HistoricalGame[] {
  const series = Array.from({ length: 11 }, () => leadAt10);
  return Array.from({ length: count }, (_, index) => ({
    matchId: `${matchPrefix}-${index}`,
    cohort: { playerId, championId: "Azir", supportChampionId: "Rakan" },
    opponentChampionId: "Orianna",
    won: index < wins,
    csByMinute: Array.from({ length: 11 }, (_, minute) => minute * 9),
    goldDiffByMinute: kind === "gold" ? series : undefined,
    killDiffByMinute: kind === "kills" ? series : undefined,
  }));
}

function game(cohort: CohortKey, matchId: string, cs10: number, won: boolean): HistoricalGame {
  const csByMinute: number[] = [];
  for (let minute = 0; minute <= 14; minute += 1) {
    csByMinute[minute] = Math.round((cs10 * minute) / 10);
  }
  return { matchId, cohort, won, csByMinute };
}
