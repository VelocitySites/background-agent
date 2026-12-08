import type { CohortKey, HistoricalGame } from "./types.ts";

export type TimelineFrame = {
  /** Milliseconds since game start, matching Riot timeline frames. */
  timestampMs: number;
  cs: number;
  goldDiff?: number;
  killDiff?: number;
};

/**
 * CS at a fractional minute, linearly bridging the two surrounding minute marks.
 * Returns null when either mark is missing.
 */
export function csAtMinute(
  csByMinute: readonly number[],
  gameTimeSec: number,
): number | null {
  if (!Number.isFinite(gameTimeSec) || gameTimeSec < 0) return null;
  const exact = gameTimeSec / 60;
  const lo = Math.floor(exact);
  const hi = Math.ceil(exact);
  const start = csByMinute[lo];
  const end = csByMinute[hi];
  if (typeof start !== "number" || typeof end !== "number") return null;
  if (lo === hi) return start;
  return start + (end - start) * (exact - lo);
}

/** Same clock lookup as CS, for gold difference and kill difference. */
export function valueAtMinute(
  series: readonly number[],
  gameTimeSec: number,
): number | null {
  return csAtMinute(series, gameTimeSec);
}

/**
 * Collapse timestamped CS frames into a per-minute series.
 * Each minute keeps the latest frame at or before that minute and carries the
 * last known CS forward, which matches how creep score accumulates.
 */
export function gameFromTimeline(input: {
  matchId: string;
  cohort: CohortKey;
  won: boolean;
  frames: TimelineFrame[];
  throughMinute?: number;
}): HistoricalGame {
  if (!input.frames.length) {
    throw new Error(`Match ${input.matchId} has no timeline frames`);
  }
  const frames = [...input.frames].sort((a, b) => a.timestampMs - b.timestampMs);
  for (const frame of frames) {
    if (!Number.isFinite(frame.timestampMs) || frame.timestampMs < 0) {
      throw new Error(`Match ${input.matchId} has a frame with invalid time`);
    }
    if (!Number.isFinite(frame.cs) || frame.cs < 0) {
      throw new Error(`Match ${input.matchId} has a frame with invalid CS`);
    }
    if (frame.goldDiff != null && !Number.isFinite(frame.goldDiff)) {
      throw new Error(`Match ${input.matchId} has a frame with invalid gold diff`);
    }
    if (frame.killDiff != null && !Number.isFinite(frame.killDiff)) {
      throw new Error(`Match ${input.matchId} has a frame with invalid kill diff`);
    }
  }
  const lastMs = frames[frames.length - 1]?.timestampMs ?? 0;
  const lastMinute = Math.floor(lastMs / 60_000);
  const through = input.throughMinute ?? lastMinute;
  const csByMinute: number[] = [];
  let carried = 0;
  for (let minute = 0; minute <= through; minute += 1) {
    const target = minute * 60_000;
    for (const frame of frames) {
      if (frame.timestampMs <= target) carried = frame.cs;
      else break;
    }
    csByMinute[minute] = carried;
  }
  return {
    matchId: input.matchId,
    cohort: input.cohort,
    won: input.won,
    csByMinute,
    goldDiffByMinute: carriedSeries(frames, through, (frame) => frame.goldDiff),
    killDiffByMinute: carriedSeries(frames, through, (frame) => frame.killDiff),
  };
}

function carriedSeries(
  frames: readonly TimelineFrame[],
  through: number,
  pick: (frame: TimelineFrame) => number | undefined,
): number[] | undefined {
  if (!frames.some((frame) => pick(frame) != null)) return undefined;
  const series: number[] = [];
  let carried: number | undefined;
  for (let minute = 0; minute <= through; minute += 1) {
    const target = minute * 60_000;
    for (const frame of frames) {
      if (frame.timestampMs <= target) {
        const value = pick(frame);
        if (value != null) carried = value;
      } else break;
    }
    if (carried != null) series[minute] = carried;
  }
  return series;
}
