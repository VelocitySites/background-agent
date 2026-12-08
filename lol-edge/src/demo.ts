import { discoverEdges, evaluateLiveSnapshot } from "./anomaly.ts";
import { buildBaselines } from "./baseline.ts";
import { LiveEdgeWatcher } from "./live.ts";
import { fastSnapshot, normalSnapshot, plantedHistory } from "./synthetic.ts";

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

if (!fast.actionable || fast.conditionalWinRate < 0.9 || normal.actionable || discoveries.length !== 1) {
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

function pct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}
