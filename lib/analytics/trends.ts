import { seriesForTeam } from "@/lib/data";
import { playerLines } from "./players";

export type Direction = "up" | "down" | "flat";

export interface TrendPoint {
  date: string;
  value: number;
}

export interface Trend {
  points: TrendPoint[];
  /** OLS slope expressed as value change per 30 days. */
  slopePer30d: number;
  recentAvg: number;
  baselineAvg: number;
  direction: Direction;
}

function dayNumber(date: string): number {
  return new Date(date + "T00:00:00Z").getTime() / 86400000;
}

export function computeTrend(points: TrendPoint[], flatBand: number): Trend {
  if (points.length < 4) {
    const avg = points.reduce((s, p) => s + p.value, 0) / Math.max(points.length, 1);
    return { points, slopePer30d: 0, recentAvg: avg, baselineAvg: avg, direction: "flat" };
  }
  const xs = points.map((p) => dayNumber(p.date));
  const ys = points.map((p) => p.value);
  const x0 = xs[0];
  const xn = xs.map((x) => x - x0);
  const n = xn.length;
  const mx = xn.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xn[i] - mx) * (ys[i] - my);
    den += (xn[i] - mx) ** 2;
  }
  const slope = den > 0 ? num / den : 0;
  const slopePer30d = slope * 30;
  const k = Math.min(5, Math.floor(n / 2));
  const recentAvg = ys.slice(-k).reduce((a, b) => a + b, 0) / k;
  const baselineAvg = my;
  const direction: Direction =
    slopePer30d > flatBand ? "up" : slopePer30d < -flatBand ? "down" : "flat";
  return { points, slopePer30d, recentAvg, baselineAvg, direction };
}

/** Per-series average rating over time. */
export function playerRatingTrend(playerId: string): Trend {
  const lines = playerLines(playerId);
  const bySeries = new Map<string, { date: string; sum: number; n: number }>();
  for (const l of lines) {
    const cur = bySeries.get(l.seriesId) ?? { date: l.date, sum: 0, n: 0 };
    cur.sum += l.line.rating;
    cur.n += 1;
    bySeries.set(l.seriesId, cur);
  }
  const points = [...bySeries.values()]
    .map((v) => ({ date: v.date, value: v.sum / v.n }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return computeTrend(points, 0.025);
}

/** Rolling series win indicator (1/0) over time; slope on round-win share. */
export function teamFormTrend(teamId: string): Trend {
  const points: TrendPoint[] = seriesForTeam(teamId).map((s) => {
    let won = 0;
    let total = 0;
    for (const m of s.maps) {
      const mine = m.rounds[teamId] ?? 0;
      const theirs = Object.entries(m.rounds)
        .filter(([id]) => id !== teamId)
        .reduce((a, [, r]) => a + r, 0);
      won += mine;
      total += mine + theirs;
    }
    return { date: s.date, value: total > 0 ? won / total : 0.5 };
  });
  points.sort((a, b) => a.date.localeCompare(b.date));
  return computeTrend(points, 0.02);
}

/**
 * Trend adjustment used by the predictor: how much above/below their window
 * average a player is projected to be right now (recent form, half-weighted).
 */
export function formAdjustment(trend: Trend): number {
  return (trend.recentAvg - trend.baselineAvg) * 0.6;
}
