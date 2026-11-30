import { getPlayer, teamPlayers } from "@/lib/data";
import type { MapName } from "@/lib/types";
import { playerLines } from "./players";

export interface MapRoleCard {
  playerId: string;
  nickname: string;
  role: string;
  ctPosition: string;
  tAssignment: string;
  mapsPlayed: number;
  rating: number;
  /** Share of the TEAM's T-side entry attempts taken by this player on this map. */
  entryShare: number;
  aShare: number;
  entryWinRate: number;
}

/**
 * "Who plays where" card for a team on a given map: scouted CT/T positions
 * plus observed entry behaviour derived from match data.
 */
export function teamMapRoles(teamId: string, map: MapName): MapRoleCard[] {
  const players = teamPlayers(teamId);
  const perPlayer = players.map((p) => {
    const lines = playerLines(p.id).filter((l) => l.map === map);
    let attempts = 0;
    let a = 0;
    let wins = 0;
    let rating = 0;
    for (const l of lines) {
      attempts += l.line.entriesA + l.line.entriesB;
      a += l.line.entriesA;
      wins += l.line.entryWins;
      rating += l.line.rating;
    }
    return {
      player: p,
      mapsPlayed: lines.length,
      attempts,
      a,
      wins,
      rating: lines.length > 0 ? rating / lines.length : 0,
    };
  });
  const teamAttempts = perPlayer.reduce((s, p) => s + p.attempts, 0);
  return perPlayer
    .map(({ player, mapsPlayed, attempts, a, wins, rating }) => ({
      playerId: player.id,
      nickname: player.nickname,
      role: player.role,
      ctPosition: player.ctPositions[map],
      tAssignment: player.tAssignments[map],
      mapsPlayed,
      rating,
      entryShare: teamAttempts > 0 ? attempts / teamAttempts : 0,
      aShare: attempts > 0 ? a / attempts : 0.5,
      entryWinRate: attempts > 0 ? wins / attempts : 0,
    }))
    .sort((x, y) => y.entryShare - x.entryShare);
}

export function playerRoleOnMap(playerId: string, map: MapName) {
  const p = getPlayer(playerId);
  return { ctPosition: p.ctPositions[map], tAssignment: p.tAssignments[map] };
}
