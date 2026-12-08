/** Lane identity the model conditions on. Support is the same-team lane partner. */
export type CohortKey = {
  playerId: string;
  championId: string;
  supportChampionId: string;
};

export type HistoricalGame = {
  matchId: string;
  cohort: CohortKey;
  /** Enemy laner champion. Absent when the matchup was not recorded. */
  opponentChampionId?: string;
  won: boolean;
  /**
   * Creep score at each whole minute. Index 10 is CS at 10:00.
   * Minutes without a sample are left unset.
   */
  csByMinute: number[];
  /** This player's gold minus the enemy laner's gold. */
  goldDiffByMinute?: number[];
  /** This player's kills minus the enemy laner's kills. */
  killDiffByMinute?: number[];
};

/** Narrowest identity first. Every level is this player, never the champion's public record. */
export type PlayerScope =
  | "player-champion-opponent"
  | "player-champion-support"
  | "player-champion"
  | "player";

export type StateFeature = "cs" | "gold-diff" | "kill-diff";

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

export type PlayerSituation = {
  playerId: string;
  championId: string;
  supportChampionId?: string;
  opponentChampionId?: string;
  odds?: MarketOdds;
};

export type PlayerEdge = {
  kind: "player";
  scope: PlayerScope;
  playerId: string;
  championId: string;
  supportChampionId: string | null;
  opponentChampionId: string | null;
  sampleSize: number;
  wins: number;
  conditionalWinRate: number;
  shrunkWinRate: number;
  wilsonLow: number;
  wilsonHigh: number;
  priorWinRate: number;
  championPublicWinRate: number | null;
  championPublicGames: number;
  /** Shrunk player rate minus other players' rate on this champion. */
  playerLift: number | null;
  impliedProbability: number | null;
  edge: number | null;
  actionable: boolean;
  reason: string;
};

export type StateReading = {
  playerId: string;
  championId: string;
  supportChampionId?: string;
  opponentChampionId?: string;
  gameTimeSec: number;
  feature: StateFeature;
  value: number;
  odds?: MarketOdds;
};

export type StateEdge = {
  kind: StateFeature;
  scope: PlayerScope;
  playerId: string;
  championId: string;
  gameTimeSec: number;
  value: number;
  expected: number;
  ahead: number;
  threshold: number;
  sampleSize: number;
  wins: number;
  conditionalWinRate: number;
  normalWinRate: number;
  shrunkWinRate: number;
  wilsonLow: number;
  wilsonHigh: number;
  impliedProbability: number | null;
  edge: number | null;
  actionable: boolean;
  reason: string;
};

export type LiveView = {
  playerId: string;
  championId: string;
  supportChampionId?: string;
  opponentChampionId?: string;
  gameTimeSec?: number;
  cs?: number;
  goldDiff?: number;
  killDiff?: number;
  odds?: MarketOdds;
};

export type Assessment = {
  player: PlayerEdge;
  state: StateEdge[];
  /** Highest-edge actionable reading, or null when nothing clears the price. */
  best: PlayerEdge | StateEdge | null;
};
