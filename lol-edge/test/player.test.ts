import assert from "node:assert/strict";
import test from "node:test";
import { assessLive } from "../src/assess.ts";
import { buildBaselines } from "../src/baseline.ts";
import { discoverPlayerEdges, evaluatePlayerEdge } from "../src/player.ts";
import { evaluateState } from "../src/state.ts";
import {
  goldLeadHistory,
  killLeadHistory,
  plantedHistory,
  playerMarketHistory,
} from "../src/synthetic.ts";
import { gameFromTimeline } from "../src/timeline.ts";
import type { HistoricalGame } from "../src/types.ts";

const fair = { decimal: 2 };
const market = buildBaselines(playerMarketHistory());

test("Hide's Azir price beats a champion-fair line, and Chovy's does not", () => {
  const hide = evaluatePlayerEdge(market, {
    playerId: "hide-on-bush",
    championId: "Azir",
    odds: fair,
  });
  const chovy = evaluatePlayerEdge(market, {
    playerId: "chovy",
    championId: "Azir",
    odds: fair,
  });

  assert.equal(hide.scope, "player-champion");
  assert.equal(hide.sampleSize, 80);
  assert.equal(hide.wins, 54);
  assert.equal(hide.championPublicWinRate, 0.5);
  assert.ok(hide.playerLift! > 0.1);
  assert.equal(hide.actionable, true);

  assert.equal(chovy.scope, "player-champion");
  assert.equal(chovy.sampleSize, 40);
  assert.equal(chovy.wins, 20);
  assert.equal(chovy.actionable, false);
});

test("a bad matchup overrides a strong champion record for the same player", () => {
  const syndra = evaluatePlayerEdge(market, {
    playerId: "hide-on-bush",
    championId: "Azir",
    opponentChampionId: "Syndra",
    odds: fair,
  });
  assert.equal(syndra.scope, "player-champion-opponent");
  assert.equal(syndra.sampleSize, 30);
  assert.equal(syndra.wins, 9);
  assert.ok(syndra.shrunkWinRate < 0.5);
  assert.equal(syndra.actionable, false);
});

test("a rare matchup falls back to this player's champion record, not the champion public rate", () => {
  const withZoe = buildBaselines([
    ...playerMarketHistory(),
    ...Array.from({ length: 4 }, (_, index) => azirGame("hide-on-bush", "Zoe", `zoe-${index}`, true)),
  ]);
  const zoe = evaluatePlayerEdge(withZoe, {
    playerId: "hide-on-bush",
    championId: "Azir",
    opponentChampionId: "Zoe",
    odds: fair,
  });
  assert.equal(zoe.scope, "player-champion");
  assert.equal(zoe.sampleSize, 84);
  assert.equal(zoe.actionable, true);
});

test("a short player sample does not borrow other Azir players", () => {
  const thin = buildBaselines([
    ...playerMarketHistory(),
    ...Array.from({ length: 8 }, (_, index) => azirGame("rookie", "Orianna", `rookie-${index}`, true)),
  ]);
  const rookie = evaluatePlayerEdge(thin, {
    playerId: "rookie",
    championId: "Azir",
    odds: fair,
  });
  assert.equal(rookie.sampleSize, 8);
  assert.equal(rookie.actionable, false);
  assert.equal(rookie.edge, null);
  assert.match(rookie.reason, /not used/);
});

test("support still splits one player's Azir record", () => {
  const history = buildBaselines(plantedHistory());
  const rakan = evaluatePlayerEdge(history, {
    playerId: "hide-on-bush",
    championId: "Azir",
    supportChampionId: "Rakan",
    odds: fair,
  });
  const nautilus = evaluatePlayerEdge(history, {
    playerId: "hide-on-bush",
    championId: "Azir",
    supportChampionId: "Nautilus",
    odds: fair,
  });
  assert.equal(rakan.scope, "player-champion-support");
  assert.equal(rakan.actionable, true);
  assert.equal(nautilus.scope, "player-champion-support");
  assert.equal(nautilus.sampleSize, 40);
  assert.equal(nautilus.actionable, false);
});

test("discovery keeps only the player who beats other players on that champion", () => {
  const found = discoverPlayerEdges(market);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.playerId, "hide-on-bush");
  assert.equal(found[0]?.championId, "Azir");
  assert.ok((found[0]?.edge ?? 0) > 0.1);
});

test("gold and kill leads use this player's median and the offered odds", () => {
  const goldIndex = buildBaselines(goldLeadHistory());
  const ahead = evaluateState(goldIndex, {
    playerId: "hide-on-bush",
    championId: "Azir",
    gameTimeSec: 600,
    feature: "gold-diff",
    value: 2000,
    odds: { decimal: 1.67 },
  });
  const even = evaluateState(goldIndex, {
    playerId: "hide-on-bush",
    championId: "Azir",
    gameTimeSec: 600,
    feature: "gold-diff",
    value: 0,
    odds: { decimal: 1.67 },
  });
  assert.equal(ahead.scope, "player-champion");
  assert.equal(ahead.expected, 0);
  assert.equal(ahead.sampleSize, 30);
  assert.equal(ahead.wins, 27);
  assert.equal(ahead.conditionalWinRate, 0.9);
  assert.equal(ahead.actionable, true);
  assert.ok(ahead.edge! > 0.1);
  assert.equal(even.ahead, 0);
  assert.equal(even.actionable, false);

  const kills = evaluateState(buildBaselines(killLeadHistory()), {
    playerId: "hide-on-bush",
    championId: "Azir",
    gameTimeSec: 600,
    feature: "kill-diff",
    value: 4,
    odds: { decimal: 1.67 },
  });
  assert.equal(kills.expected, 0);
  assert.equal(kills.sampleSize, 30);
  assert.equal(kills.actionable, true);
});

test("a CS lead is measured against this player, not the other Azir player's pace", () => {
  const games: HistoricalGame[] = [];
  for (let index = 0; index < 40; index += 1) {
    games.push(csGame("hide-on-bush", 90, `hide-cs-${index}`));
    games.push(csGame("azir-field", 50, `field-cs-${index}`));
  }
  const signal = evaluateState(buildBaselines(games), {
    playerId: "hide-on-bush",
    championId: "Azir",
    gameTimeSec: 600,
    feature: "cs",
    value: 100,
    odds: fair,
  });
  assert.equal(signal.expected, 90);
  assert.equal(signal.ahead, 10);
  assert.equal(signal.actionable, false);
  assert.match(signal.reason, /this player's normal/);
});

test("the best live edge is the lead that clears the price by the most", () => {
  const assessment = assessLive(buildBaselines(goldLeadHistory()), {
    playerId: "hide-on-bush",
    championId: "Azir",
    gameTimeSec: 600,
    goldDiff: 2000,
    odds: { decimal: 1.67 },
  });
  assert.equal(assessment.player.actionable, false);
  assert.equal(assessment.best?.kind, "gold-diff");
  assert.equal(assessment.best?.actionable, true);
});

test("timeline frames carry gold and kill difference forward", () => {
  const game = gameFromTimeline({
    matchId: "KR_2",
    cohort: {
      playerId: "hide-on-bush",
      championId: "Azir",
      supportChampionId: "Rakan",
    },
    won: true,
    throughMinute: 10,
    frames: [
      { timestampMs: 0, cs: 0, goldDiff: -100 },
      { timestampMs: 600_000, cs: 90, goldDiff: 1500, killDiff: 3 },
    ],
  });
  assert.equal(game.goldDiffByMinute?.[1], -100);
  assert.equal(game.goldDiffByMinute?.[10], 1500);
  assert.equal(game.killDiffByMinute?.[9], undefined);
  assert.equal(game.killDiffByMinute?.[10], 3);
});

function azirGame(playerId: string, opponentChampionId: string, matchId: string, won: boolean): HistoricalGame {
  return {
    matchId,
    cohort: { playerId, championId: "Azir", supportChampionId: "Rakan" },
    opponentChampionId,
    won,
    csByMinute: [0],
  };
}

function csGame(playerId: string, cs10: number, matchId: string): HistoricalGame {
  return {
    matchId,
    cohort: { playerId, championId: "Azir", supportChampionId: "Rakan" },
    won: true,
    csByMinute: Array.from({ length: 15 }, (_, minute) => Math.round((cs10 * minute) / 10)),
  };
}
