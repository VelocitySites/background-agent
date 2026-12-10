import assert from "node:assert/strict";
import test from "node:test";
import { createBoard, frameAt } from "../src/broadcast.ts";
import { americanFromDecimal } from "../src/odds.ts";

test("american prices match the decimal quote", () => {
  assert.equal(americanFromDecimal(2), 100);
  assert.equal(americanFromDecimal(1.67), -149);
  assert.equal(americanFromDecimal(2.25), 125);
});

test("the lane is quiet at 6:00 and loud at 10:00", () => {
  const quiet = createBoard(0);
  quiet.apply({ gameTimeSec: 6 * 60 });
  const early = quiet.view();
  assert.equal(early.hero, null);
  assert.equal(early.opportunities.length, 0);
  assert.equal(early.teams[0]?.decimal, 1.67);
  assert.equal(early.teams[0]?.american, "-149");
  assert.equal(early.teams[1]?.decimal, 2.25);

  const live = createBoard(0);
  live.apply({ gameTimeSec: 10 * 60 });
  const spike = live.view();
  assert.ok(spike.hero);
  assert.ok(spike.hero.edge > 0.05);
  assert.match(spike.hero.shareText, /1\.67/);
  assert.match(spike.hero.shareText, /-149/);
  assert.match(spike.hero.shareText, /2\.25/);
  const kinds = new Set(spike.opportunities.map((item) => item.kind));
  assert.equal(kinds.has("cs"), true);
  assert.equal(kinds.has("gold-diff"), true);
  assert.equal(kinds.has("kill-diff"), true);
});

test("shortening Hide's price removes the live read and keeps the earlier share", () => {
  const board = createBoard(0);
  board.apply({ gameTimeSec: 10 * 60 });
  const found = board.view();
  const firstShare = found.opportunities[0]?.shareText ?? "";
  board.apply({ hideDecimal: 1.2 });
  const cooled = board.view();
  assert.equal(cooled.hero, null);
  assert.equal(cooled.teams[0]?.decimal, 1.2);
  assert.ok(cooled.opportunities.some((item) => item.shareText === firstShare));
  assert.match(firstShare, /1\.67/);
});

test("desk mode uses the numbers you type instead of the replay", () => {
  const board = createBoard(0);
  board.apply({
    mode: "desk",
    gameTimeSec: 10 * 60,
    cs: 130,
    goldDiff: 2000,
    killDiff: 4,
  });
  const typed = board.view();
  assert.equal(typed.status, "Desk");
  assert.equal(typed.running, false);
  assert.equal(typed.cs, 130);
  assert.ok(typed.hero);
});

test("replay time follows the wall clock and pause holds it", () => {
  const board = createBoard(1_000);
  board.apply({ restart: true, speed: 20 });
  board.advance(1_000);
  const start = board.view().gameTimeSec;
  board.advance(2_000);
  const moved = board.view().gameTimeSec;
  assert.ok(moved > start);
  assert.equal(frameAt(0).cs, 0);
  board.apply({ running: false });
  const held = board.view().gameTimeSec;
  board.advance(5_000);
  assert.equal(board.view().gameTimeSec, held);
});

test("the library has a pre-game player edge and an in-game pace edge", () => {
  const review = createBoard(0).view().review;
  assert.ok(review.some((card) => card.when === "Before the game" && card.title.includes("Hide")));
  assert.ok(review.some((card) => card.when === "During a game" && card.body.includes("30 or more CS")));
});
