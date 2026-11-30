import { dataset } from "@/lib/data";
import type { MapName, Series } from "@/lib/types";

export interface H2HMeeting {
  seriesId: string;
  date: string;
  event: string;
  bestOf: 1 | 3;
  winnerId: string;
  /** Per played map: name, winner, score from team A's perspective. */
  maps: Array<{ map: MapName; winnerId: string; scoreA: number; scoreB: number }>;
}

export interface H2HSummary {
  teamAId: string;
  teamBId: string;
  seriesWinsA: number;
  seriesWinsB: number;
  meetings: H2HMeeting[];
  /** Map -> head-to-head record on that map. */
  perMap: Partial<Record<MapName, { played: number; winsA: number }>>;
}

export function headToHead(teamAId: string, teamBId: string): H2HSummary {
  const meetings: H2HMeeting[] = [];
  const perMap: H2HSummary["perMap"] = {};
  let seriesWinsA = 0;
  let seriesWinsB = 0;

  for (const s of dataset.series as Series[]) {
    if (!(s.teamIds.includes(teamAId) && s.teamIds.includes(teamBId))) continue;
    if (s.winnerId === teamAId) seriesWinsA++;
    else seriesWinsB++;
    meetings.push({
      seriesId: s.id,
      date: s.date,
      event: s.event,
      bestOf: s.bestOf,
      winnerId: s.winnerId,
      maps: s.maps.map((m) => {
        const rec = (perMap[m.map] ??= { played: 0, winsA: 0 });
        rec.played++;
        if (m.winnerId === teamAId) rec.winsA++;
        return {
          map: m.map,
          winnerId: m.winnerId,
          scoreA: m.rounds[teamAId] ?? 0,
          scoreB: m.rounds[teamBId] ?? 0,
        };
      }),
    });
  }
  meetings.sort((x, y) => y.date.localeCompare(x.date));
  return { teamAId, teamBId, seriesWinsA, seriesWinsB, meetings, perMap };
}

/**
 * Logit-space shift for team A on a map from head-to-head history, shrunk
 * hard because H2H samples are tiny (n/(n+4), capped weight).
 */
export function h2hMapShift(summary: H2HSummary, map: MapName): number {
  const rec = summary.perMap[map];
  if (!rec || rec.played === 0) return 0;
  const wr = rec.winsA / rec.played;
  return (wr - 0.5) * (rec.played / (rec.played + 4)) * 1.1;
}
