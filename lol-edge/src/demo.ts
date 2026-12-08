import { assessLive } from "./assess.ts";
import { discoverEdges, evaluateLiveSnapshot } from "./anomaly.ts";
import { buildBaselines } from "./baseline.ts";
import { LiveEdgeWatcher } from "./live.ts";
import { discoverPlayerEdges, evaluatePlayerEdge } from "./player.ts";
import {
  fastSnapshot,
  goldLeadHistory,
  normalSnapshot,
  plantedHistory,
  playerMarketHistory,
} from "./synthetic.ts";

const history = plantedHistory();
const index = buildBaselines(history);
const odds = { decimal: 1.67 };
const fast = evaluateLiveSnapshot(index, fastSnapshot(odds));
const normal = evaluateLiveSnapshot(index, normalSnapshot(odds));
const discoveries = discoverEdges(index, 10).filter((row) => row.actionable);
const watcher = new LiveEdgeWatcher(index);
const firstAlert = watcher.push(fastSnapshot(odds));
const repeat = watcher.push(fastSnapshot(odds));

console.log("League pace edge, planted Azir + Rakan history");
console.log(`Historical games: ${history.length}`);
console.log("");
console.log(formatSignal("Live, 130 CS at 10:00, decimal odds 1.67", fast));
console.log("");
console.log(formatSignal("Live, 90 CS at 10:00, decimal odds 1.67", normal));
console.log("");
console.log(`Actionable cohorts at 10:00: ${discoveries.length}`);
for (const row of discoveries) {
  console.log(
    `  ${row.cohort.championId} + ${row.cohort.supportChampionId}: ` +
      `${pct(row.conditionalWinRate)} when 30+ CS ahead of the normal ${Math.round(row.expectedCs)} CS ` +
      `(n=${row.sampleSize}), against a normal-pace win rate of ${pct(row.normalWinRate)}`,
  );
}
console.log("");
console.log(`Watcher alerts on the first fast tick: ${firstAlert?.actionable === true}`);
console.log(`Watcher stays quiet on the next tick: ${repeat == null}`);

const fair = { decimal: 2 };
const prices = buildBaselines(playerMarketHistory());
const hide = evaluatePlayerEdge(prices, {
  playerId: "hide-on-bush",
  championId: "Azir",
  odds: fair,
});
const chovy = evaluatePlayerEdge(prices, {
  playerId: "chovy",
  championId: "Azir",
  odds: fair,
});
const syndra = evaluatePlayerEdge(prices, {
  playerId: "hide-on-bush",
  championId: "Azir",
  opponentChampionId: "Syndra",
  odds: fair,
});
const playerEdges = discoverPlayerEdges(prices);
const gold = assessLive(buildBaselines(goldLeadHistory()), {
  playerId: "hide-on-bush",
  championId: "Azir",
  gameTimeSec: 600,
  goldDiff: 2000,
  odds,
});

console.log("");
console.log("Player price versus a fair Azir line (decimal 2.00, other Azir players win 50%)");
console.log(formatPlayer(hide));
console.log(formatPlayer(chovy));
console.log(formatPlayer(syndra));
console.log(`Players who beat the champion's public rate: ${playerEdges.map((edge) => edge.playerId).join(", ")}`);
console.log("");
console.log("Gold lead versus decimal odds 1.67");
console.log(
  `  ${gold.best?.kind ?? "none"}: ${gold.best?.actionable ? "SIGNAL" : "NO SIGNAL"} ${gold.best && "ahead" in gold.best ? `+${gold.best.ahead} gold, edge ${points(gold.best.edge)}` : ""}`,
);
console.log(`  ${gold.best?.reason ?? ""}`);

if (
  !fast.actionable ||
  fast.conditionalWinRate < 0.9 ||
  normal.actionable ||
  discoveries.length !== 1 ||
  !hide.actionable ||
  chovy.actionable ||
  syndra.actionable ||
  playerEdges.length !== 1 ||
  gold.best?.kind !== "gold-diff"
) {
  console.error("Planted edge was not detected");
  process.exit(1);
}

function formatSignal(title: string, signal: ReturnType<typeof evaluateLiveSnapshot>): string {
  const lines = [
    title,
    `  CS ${signal.cs} versus normal ${signal.expectedCs.toFixed(0)} (${signal.csAhead >= 0 ? "+" : ""}${signal.csAhead.toFixed(0)} CS)`,
  ];
  if (signal.csAhead >= signal.threshold) {
    const edge =
      signal.edge == null ? "n/a" : `${signal.edge >= 0 ? "+" : ""}${(signal.edge * 100).toFixed(1)} pts`;
    lines.push(
      `  Ahead games ${signal.wins}/${signal.sampleSize} = ${pct(signal.conditionalWinRate)} raw, ${pct(signal.shrunkWinRate)} shrunk`,
      `  95% lower bound ${pct(signal.wilsonLow)}; normal pace ${pct(signal.normalWinRate)}; edge ${edge}`,
    );
  }
  lines.push(`  ${signal.actionable ? "SIGNAL" : "NO SIGNAL"}: ${signal.reason}`);
  return lines.join("\n");
}

function formatPlayer(edge: ReturnType<typeof evaluatePlayerEdge>): string {
  const price = edge.edge == null ? "n/a" : points(edge.edge);
  return [
    `  ${edge.actionable ? "SIGNAL" : "NO SIGNAL"} ${edge.scope}: ${edge.wins}/${edge.sampleSize} raw, ${pct(edge.shrunkWinRate)} shrunk, edge ${price}`,
    `  ${edge.reason}`,
  ].join("\n");
}

function points(edge: number | null): string {
  if (edge == null) return "n/a";
  return `${edge >= 0 ? "+" : ""}${(edge * 100).toFixed(1)} pts`;
}

function pct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}
