import raw from "@/data/dataset.json";
import type { Dataset, Player, Series, Team } from "./types";

export const dataset = raw as unknown as Dataset;

const teamById = new Map<string, Team>(dataset.teams.map((t) => [t.id, t]));
const playerById = new Map<string, Player>(dataset.players.map((p) => [p.id, p]));

export function getTeam(id: string): Team {
  const t = teamById.get(id);
  if (!t) throw new Error(`unknown team ${id}`);
  return t;
}

export function getPlayer(id: string): Player {
  const p = playerById.get(id);
  if (!p) throw new Error(`unknown player ${id}`);
  return p;
}

export function teamPlayers(teamId: string): Player[] {
  return getTeam(teamId).playerIds.map(getPlayer);
}

export function seriesForTeam(teamId: string): Series[] {
  return dataset.series.filter((s) => s.teamIds.includes(teamId));
}

export function seriesForPlayer(playerId: string): Series[] {
  const teamId = getPlayer(playerId).teamId;
  return seriesForTeam(teamId);
}
