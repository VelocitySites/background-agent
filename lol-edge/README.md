# lol-edge

Statistical starter for a League of Legends betting model. It does not place bets.

The first edge it knows how to measure: for one player on one champion with one support, what is a normal creep-score pace, and what happened in games where that player was at least 30 CS ahead of it?

Normal pace is the median CS at that game time, so a streak of fast games does not redefine normal. Win rates in the fast slice are shrunk toward the normal-pace win rate, and a 95% Wilson lower bound has to clear the bookmaker's implied probability before the signal is actionable. A single offered price still includes the book's margin.

## Run

From `lol-edge/`:

```bash
npm test
npm run demo
npm run typecheck
```

The demo replays a planted Azir + Rakan history: 90 CS at 10:00 wins 47.5% of the time, and 130 CS wins 90%. Decimal odds of 1.67 imply about 60%.

## Live use

Feed `LiveEdgeWatcher.push` a snapshot whenever you have a fresh CS reading:

```ts
import { buildBaselines, LiveEdgeWatcher } from "./src/index.ts";

const watcher = new LiveEdgeWatcher(buildBaselines(historicalGames));
const signal = watcher.push({
  cohort: {
    playerId: "hide-on-bush",
    championId: "Azir",
    supportChampionId: "Rakan",
  },
  gameTimeSec: 600,
  cs: 130,
  odds: { decimal: 1.67 },
});
```

`gameFromTimeline` turns Riot-style `{ timestampMs, cs }` frames into the per-minute series the model stores. Historical games must be the same player, champion, and lane partner. Do not include the live game in that history.

This is a historical association. A CS lead often shows up because the lane is already winning, so it is not by itself a cause of the win rate. The next data to add is a real match timeline feed and a line that can be compared at the same game clock the bet is offered.
