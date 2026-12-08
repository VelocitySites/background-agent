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

function game(cohort: CohortKey, matchId: string, cs10: number, won: boolean): HistoricalGame {
  const csByMinute: number[] = [];
  for (let minute = 0; minute <= 14; minute += 1) {
    csByMinute[minute] = Math.round((cs10 * minute) / 10);
  }
  return { matchId, cohort, won, csByMinute };
}
