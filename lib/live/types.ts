/**
 * Live-tracking schema: the adapter contract between a live data source and
 * the live analytics/win-probability engine.
 *
 * The bundled source is a seeded simulator (`lib/live/simulator.ts`), but any
 * feed that can emit `LiveRound` records works unchanged — CS2 Game State
 * Integration, GOTV/demo parsing, or a scorebot. See docs/live-ingestion.md.
 */
import type { MapName } from "@/lib/types";

export type RoundEndReason = "elimination" | "bomb" | "defuse" | "time";

/** One player's contribution to a single finished round. */
export interface LiveRoundPlayerStats {
  playerId: string;
  kills: number;
  deaths: 0 | 1;
  headshots: number;
  damage: number;
  /** Ms from round start to this player's first shot; null if never fired. */
  ttfsMs: number | null;
  /** Avg ms to convert the duels this player won this round; null if no kill. */
  ttkMs: number | null;
  openingKill: boolean;
  openingDeath: boolean;
  smokesThrown: number;
  /** Smokes that missed their intended lineup/spot. */
  smokesMissed: number;
  flashesThrown: number;
  teammatesFlashed: number;
}

/** One finished round, as reported by a live feed. */
export interface LiveRound {
  roundNo: number;
  winnerId: string;
  /** Which team played CT this round. */
  ctTeamId: string;
  endReason: RoundEndReason;
  /** Normalized equipment value each team brought into the round, 0..1. */
  equipment: Record<string, number>;
  players: LiveRoundPlayerStats[];
}

/** Accumulated state of a live map. */
export interface LiveMatchState {
  map: MapName;
  teamAId: string;
  teamBId: string;
  /** True when team A started the map on CT. */
  aStartsCT: boolean;
  rounds: LiveRound[];
}

/** Serializable pre-match baselines the live engine compares against. */
export interface PlayerBaseline {
  playerId: string;
  nickname: string;
  role: string;
  teamId: string;
  rating: number;
  killsPerRound: number;
  adr: number;
  hsPct: number;
  ttkMs: number;
  ttfsMs: number;
  smokeMissRate: number;
  teamFlashRate: number;
  smokesPerRound: number;
  flashesPerRound: number;
  /** Share of the team's opening attempts on this map (drives sim + display). */
  openingShare: number;
  /** Historical hot/cold spillover profile (see lib/analytics/synergy.ts). */
  impact: {
    winRateHot: number;
    winRateCold: number;
    winRateOverall: number;
    hotMaps: number;
    coldMaps: number;
    reliable: boolean;
    /** Teammate with the largest rating lift when this player runs hot. */
    topTeammate: { nickname: string; lift: number } | null;
    oppDeltaWhenHot: number;
  };
}

export interface TeamLiveBaseline {
  teamId: string;
  name: string;
  shortName: string;
  /** Historical strength on this map, 0..1 (veto-profile strength). */
  mapStrength: number;
  players: PlayerBaseline[];
}

export interface LiveBaselinePack {
  map: MapName;
  teamA: TeamLiveBaseline;
  teamB: TeamLiveBaseline;
  /** Pre-match P(team A wins this map) from the series predictor. */
  pPriorA: number;
  /** League CT-side round share on this map, 0..1. */
  ctBias: number;
}
