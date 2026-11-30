import { getPlayer, seriesForPlayer } from "@/lib/data";
import type { MapName, PlayerMapLine, Series } from "@/lib/types";

export interface StatAgg {
  mapsPlayed: number;
  kills: number;
  deaths: number;
  kd: number;
  adr: number;
  hsPct: number;
  ttkMs: number;
  /** Avg time from round start to first shot, ms. */
  ttfsMs: number;
  rating: number;
  entriesA: number;
  entriesB: number;
  entryAttempts: number;
  entryWinRate: number;
  /** Share of entry attempts aimed at the A side, 0..1. */
  aShare: number;
  smokesThrown: number;
  smokesMissed: number;
  /** Share of smokes that missed their lineup, 0..1. */
  smokeMissRate: number;
  flashesThrown: number;
  teammatesFlashed: number;
}

export interface PlayerMapAgg extends StatAgg {
  map: MapName;
  /** Deltas vs the player's own all-map baseline. */
  dRating: number;
  dHsPct: number;
  dTtkMs: number;
  dAdr: number;
}

export interface PlayerProfile {
  playerId: string;
  overall: StatAgg;
  perMap: PlayerMapAgg[];
  bestMap?: MapName;
  worstMap?: MapName;
}

function aggregate(lines: PlayerMapLine[], weights?: number[]): StatAgg {
  const n = lines.length;
  if (n === 0) {
    return {
      mapsPlayed: 0, kills: 0, deaths: 0, kd: 0, adr: 0, hsPct: 0, ttkMs: 0, ttfsMs: 0,
      rating: 0, entriesA: 0, entriesB: 0, entryAttempts: 0, entryWinRate: 0, aShare: 0.5,
      smokesThrown: 0, smokesMissed: 0, smokeMissRate: 0, flashesThrown: 0, teammatesFlashed: 0,
    };
  }
  const w = weights ?? lines.map(() => 1);
  const wSum = w.reduce((a, b) => a + b, 0);
  let kills = 0, deaths = 0, headshots = 0, entriesA = 0, entriesB = 0, entryWins = 0;
  let smokesThrown = 0, smokesMissed = 0, flashesThrown = 0, teammatesFlashed = 0;
  let adr = 0, ttk = 0, ttfs = 0, rating = 0;
  lines.forEach((l, i) => {
    kills += l.kills;
    deaths += l.deaths;
    headshots += l.headshots;
    entriesA += l.entriesA;
    entriesB += l.entriesB;
    entryWins += l.entryWins;
    smokesThrown += l.smokesThrown;
    smokesMissed += l.smokesMissed;
    flashesThrown += l.flashesThrown;
    teammatesFlashed += l.teammatesFlashed;
    adr += l.adr * w[i];
    ttk += l.ttkMs * w[i];
    ttfs += l.ttfsMs * w[i];
    rating += l.rating * w[i];
  });
  const attempts = entriesA + entriesB;
  return {
    mapsPlayed: n,
    kills,
    deaths,
    kd: deaths > 0 ? kills / deaths : kills,
    adr: adr / wSum,
    hsPct: kills > 0 ? headshots / kills : 0,
    ttkMs: ttk / wSum,
    ttfsMs: ttfs / wSum,
    rating: rating / wSum,
    entriesA,
    entriesB,
    entryAttempts: attempts,
    entryWinRate: attempts > 0 ? entryWins / attempts : 0,
    aShare: attempts > 0 ? entriesA / attempts : 0.5,
    smokesThrown,
    smokesMissed,
    smokeMissRate: smokesThrown > 0 ? smokesMissed / smokesThrown : 0,
    flashesThrown,
    teammatesFlashed,
  };
}

export interface DatedLine {
  date: string;
  map: MapName;
  line: PlayerMapLine;
  seriesId: string;
  opponentId: string;
}

export function playerLines(playerId: string, series?: Series[]): DatedLine[] {
  const player = getPlayer(playerId);
  const ss = series ?? seriesForPlayer(playerId);
  const out: DatedLine[] = [];
  for (const s of ss) {
    const opponentId = s.teamIds[0] === player.teamId ? s.teamIds[1] : s.teamIds[0];
    for (const m of s.maps) {
      const line = m.lines.find((l) => l.playerId === playerId);
      if (line) out.push({ date: s.date, map: m.map, line, seriesId: s.id, opponentId });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function playerProfile(playerId: string): PlayerProfile {
  const lines = playerLines(playerId);
  const overall = aggregate(lines.map((l) => l.line));
  const byMap = new Map<MapName, PlayerMapLine[]>();
  for (const l of lines) {
    if (!byMap.has(l.map)) byMap.set(l.map, []);
    byMap.get(l.map)!.push(l.line);
  }
  const perMap: PlayerMapAgg[] = [...byMap.entries()]
    .map(([map, ls]) => {
      const agg = aggregate(ls);
      return {
        map,
        ...agg,
        dRating: agg.rating - overall.rating,
        dHsPct: agg.hsPct - overall.hsPct,
        dTtkMs: agg.ttkMs - overall.ttkMs,
        dAdr: agg.adr - overall.adr,
      };
    })
    .sort((a, b) => b.rating - a.rating);
  const played = perMap.filter((m) => m.mapsPlayed >= 3);
  return {
    playerId,
    overall,
    perMap,
    bestMap: played[0]?.map,
    worstMap: played[played.length - 1]?.map,
  };
}
