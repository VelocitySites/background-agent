/**
 * Core domain types.
 *
 * Everything downstream (trends, veto models, role maps, predictions) is
 * derived from match-level records (`Series`), so swapping the bundled sample
 * dataset for a live ingestion source (HLTV / bo3.gg demos) only requires
 * producing these same shapes.
 */

export const MAPS = [
  "ancient",
  "anubis",
  "dust2",
  "inferno",
  "mirage",
  "nuke",
  "train",
] as const;

export type MapName = (typeof MAPS)[number];

export const MAP_LABELS: Record<MapName, string> = {
  ancient: "Ancient",
  anubis: "Anubis",
  dust2: "Dust2",
  inferno: "Inferno",
  mirage: "Mirage",
  nuke: "Nuke",
  train: "Train",
};

export type Role = "AWP" | "Entry" | "Lurker" | "Support" | "IGL" | "Rifler";

export interface Player {
  id: string;
  nickname: string;
  teamId: string;
  role: Role;
  /** Scouted CT-side position per map, e.g. mirage -> "B anchor". */
  ctPositions: Record<MapName, string>;
  /** Scouted T-side job per map, e.g. "Entry A main". */
  tAssignments: Record<MapName, string>;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  region: string;
  seed: number;
  playerIds: string[];
}

export type VetoActionKind = "ban" | "pick" | "decider";

export interface VetoAction {
  /** teamId, or null for the leftover decider map. */
  teamId: string | null;
  kind: VetoActionKind;
  map: MapName;
}

/** One player's box score on one map of one series. */
export interface PlayerMapLine {
  playerId: string;
  kills: number;
  deaths: number;
  headshots: number;
  adr: number;
  /** Avg time-to-kill in won duels, milliseconds. */
  ttkMs: number;
  /** Avg time from round start to this player's first shot, milliseconds. */
  ttfsMs: number;
  rating: number;
  /** T-side opening attempts split by bombsite (entry tracking). */
  entriesA: number;
  entriesB: number;
  entryWins: number;
  /** Utility discipline: smokes thrown / smokes that missed their lineup. */
  smokesThrown: number;
  smokesMissed: number;
  flashesThrown: number;
  teammatesFlashed: number;
}

export interface MapResult {
  map: MapName;
  /** teamId -> rounds won. */
  rounds: Record<string, number>;
  winnerId: string;
  lines: PlayerMapLine[];
}

export interface Series {
  id: string;
  /** ISO date (yyyy-mm-dd). */
  date: string;
  event: string;
  bestOf: 1 | 3;
  teamIds: [string, string];
  veto: VetoAction[];
  maps: MapResult[];
  winnerId: string;
}

export interface Dataset {
  generatedAt: string;
  eventName: string;
  teams: Team[];
  players: Player[];
  series: Series[];
}
