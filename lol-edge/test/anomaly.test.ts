import assert from "node:assert/strict";
import test from "node:test";
import { discoverEdges, evaluateLiveSnapshot } from "../src/anomaly.ts";
import { buildBaselines } from "../src/baseline.ts";
import { LiveEdgeWatcher } from "../src/live.ts";
import { impliedProbability } from "../src/odds.ts";
import { gameFromTimeline } from "../src/timeline.ts";
import {
  AZIR_NAUTILUS,
  AZIR_RAKAN,
  fastSnapshot,
  normalSnapshot,
  plantedHistory,
} from "../src/synthetic.ts";

const index = buildBaselines(plantedHistory());
const offered = { decimal: 1.67 };

test("decimal and american odds convert to implied probability", () => {
  assert.ok(Math.abs(impliedProbability({ decimal: 2 }) - 0.5) < 1e-12);
  assert.ok(Math.abs(impliedProbability({ decimal: 1.67 }) - 1 / 1.67) < 1e-12);
  assert.ok(Math.abs(impliedProbability({ american: -150 }) - 0.6) < 1e-12);
  assert.ok(Math.abs(impliedProbability({ american: 150 }) - 0.4) < 1e-12);
  assert.throws(() => impliedProbability({ decimal: 1.67, american: -150 }), /exactly one/);
  assert.throws(() => impliedProbability({ decimal: 1 }), /greater than 1/);
});

test("fast Azir with Rakan beats 1.67 odds, and a normal pace does not", () => {
  const fast = evaluateLiveSnapshot(index, fastSnapshot(offered));
  const normal = evaluateLiveSnapshot(index, normalSnapshot(offered));

  assert.equal(fast.expectedCs, 90);
  assert.equal(fast.csAhead, 40);
  assert.equal(fast.sampleSize, 40);
  assert.equal(fast.wins, 36);
  assert.equal(fast.conditionalWinRate, 0.9);
  assert.equal(fast.normalWinRate, 38 / 80);
  assert.ok(fast.wilsonLow > fast.impliedProbability!);
  assert.ok(fast.edge! > 0.1);
  assert.equal(fast.actionable, true);

  assert.equal(normal.csAhead, 0);
  assert.equal(normal.actionable, false);
});

test("the same fast CS with Nautilus is normal for that pair and is not an edge", () => {
  const signal = evaluateLiveSnapshot(index, {
    cohort: AZIR_NAUTILUS,
    gameTimeSec: 600,
    cs: 130,
    odds: offered,
  });
  assert.equal(signal.expectedCs, 130);
  assert.equal(signal.csAhead, 0);
  assert.equal(signal.actionable, false);
  assert.equal(signal.sampleSize, 0);
});

test("Rakan history is not mixed into a different support", () => {
  const signal = evaluateLiveSnapshot(index, fastSnapshot(offered));
  assert.equal(signal.cohort.supportChampionId, AZIR_RAKAN.supportChampionId);
  assert.equal(signal.historyGames, 120);
});

test("a handful of perfect games is not enough to bet", () => {
  const cohort = {
    playerId: "rookie",
    championId: "Orianna",
    supportChampionId: "Leona",
  };
  const games = Array.from({ length: 8 }, (_, i) => ({
    matchId: `tiny-${i}`,
    cohort,
    won: true,
    csByMinute: curve(i < 5 ? 80 : 130),
  }));
  const tiny = buildBaselines(games);
  const signal = evaluateLiveSnapshot(tiny, {
    cohort,
    gameTimeSec: 600,
    cs: 130,
    odds: offered,
  });
  assert.ok(signal.sampleSize < 25);
  assert.equal(signal.actionable, false);
  assert.match(signal.reason, /required/);
});

test("discovery surfaces only the Rakan pace anomaly", () => {
  const rows = discoverEdges(index, 10).filter((row) => row.actionable);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.cohort.supportChampionId, "Rakan");
  assert.equal(rows[0]?.conditionalWinRate, 0.9);
  assert.ok(rows[0]!.lift > 0.2);
});

test("the live watcher alerts once per pace spike", () => {
  const watcher = new LiveEdgeWatcher(index);
  const first = watcher.push(fastSnapshot(offered));
  const second = watcher.push({ ...fastSnapshot(offered), cs: 134 });
  const calm = watcher.push(normalSnapshot(offered));
  const again = watcher.push(fastSnapshot(offered));
  assert.equal(first?.actionable, true);
  assert.equal(second, null);
  assert.equal(calm, null);
  assert.equal(again?.actionable, true);
});

test("timeline frames become the CS series used by the model", () => {
  const game = gameFromTimeline({
    matchId: "KR_1",
    cohort: AZIR_RAKAN,
    won: true,
    frames: [
      { timestampMs: 0, cs: 0 },
      { timestampMs: 60_000, cs: 8 },
      { timestampMs: 180_000, cs: 31 },
    ],
    throughMinute: 3,
  });
  assert.deepEqual(game.csByMinute, [0, 8, 8, 31]);
});

function curve(cs10: number): number[] {
  return Array.from({ length: 15 }, (_, minute) => Math.round((cs10 * minute) / 10));
}
