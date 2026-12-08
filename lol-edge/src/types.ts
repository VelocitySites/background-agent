/** Lane identity the model conditions on. Support is the same-team lane partner. */
export type CohortKey = {
  playerId: string;
  championId: string;
  supportChampionId: string;
};

export type HistoricalGame = {
  matchId: string;
  cohort: CohortKey;
  won: boolean;
  /**
   * Creep score at each whole minute. Index 10 is CS at 10:00.
   * Minutes without a sample are left unset.
   */
  csByMinute: number[];
};

export type MarketOdds = {
  /** Decimal odds, such as 1.67. Must be greater than 1. */
  decimal?: number;
  /** American odds, such as -150 or +130. Must not be 0. */
  american?: number;
};

export type LiveSnapshot = {
  cohort: CohortKey;
  /** Seconds since the game started. */
  gameTimeSec: number;
  cs: number;
  odds?: MarketOdds;
};

export type EvaluateOptions = {
  /** How far ahead of this cohort's normal CS counts as the anomaly. */
  csThreshold?: number;
  /** Ahead-games required before a signal can recommend an edge. */
  minSamples?: number;
  /** Pulls a small ahead-sample toward the normal-pace win rate. */
  priorStrength?: number;
  /** Minimum shrunk win rate minus implied probability. */
  minEdge?: number;
  /** Wilson interval z-score. Defaults to the 95% interval. */
  z?: number;
};

export type EdgeSignal = {
  cohort: CohortKey;
  gameTimeSec: number;
  cs: number;
  expectedCs: number;
  csAhead: number;
  threshold: number;
  historyGames: number;
  sampleSize: number;
  wins: number;
  conditionalWinRate: number;
  normalWinRate: number;
  shrunkWinRate: number;
  wilsonLow: number;
  wilsonHigh: number;
  baseWinRate: number;
  impliedProbability: number | null;
  edge: number | null;
  actionable: boolean;
  reason: string;
};

export type Discovery = {
  cohort: CohortKey;
  minute: number;
  expectedCs: number;
  historyGames: number;
  sampleSize: number;
  wins: number;
  conditionalWinRate: number;
  normalWinRate: number;
  shrunkWinRate: number;
  wilsonLow: number;
  wilsonHigh: number;
  baseWinRate: number;
  lift: number;
  actionable: boolean;
};
