# lol-edge

Statistical starter for a League of Legends betting model. It does not place bets.

Edges are this player's history, not the champion's public win rate. The price uses the narrowest slice that still has enough games:

1. This player on this champion against this enemy champion
2. This player on this champion with this support
3. This player on this champion
4. This player across champions

Other players on the same champion are reported beside the signal so you can see what a champion-priced market may already know. Their games are never the bet. A matchup with enough games overrides a strong champion record, and a handful of games does not borrow the champion's public rate.

The same odds test is applied to live leads, each measured against this player's own median:

- Creep score at least 30 ahead
- Gold difference at least 800 ahead of normal
- Kill difference at least 2 ahead of normal

A 95% Wilson lower bound has to clear the bookmaker's implied probability, after the rate is shrunk toward the broader player sample. A single offered price still includes the book's margin.

## Run

From `lol-edge/`:

```bash
npm test
npm run demo
npm run ui
```

`npm run ui` opens the lane board at http://127.0.0.1:4173. The live match replays on its own. Type the book’s decimal odds into the team cards, share a read when it appears, and switch to the library for the edges already in his history. “Type the live game yourself” uses numbers you enter instead of the replay.

The demo replays planted history. Hide on Azir with Rakan wins 90% of games at 130 CS by 10:00, against a normal 90 CS. Separately, Hide's Azir record beats a fair 50% champion price, the same record into Syndra does not, and a +2000 gold lead beats decimal odds of 1.67.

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

`assessLive` scores the player price and any CS, gold, or kill lead on one snapshot, then returns the largest edge that clears the odds. `gameFromTimeline` turns Riot-style frames (`timestampMs`, `cs`, `goldDiff`, `killDiff`) into the per-minute series. Do not include the live game in the history.

This is a historical association. A CS lead often shows up because the lane is already winning, so it is not by itself a cause of the win rate. The next data to add is a real match timeline feed and a line that can be compared at the same game clock the bet is offered.
