# Live ingestion — plugging a real feed into the live tracker

The live tracker (`/live`) is split into two halves:

1. **A feed** that emits `LiveRound` records (one per finished round).
2. **The analytics/prediction engine** (`lib/live/model.ts`), which consumes
   `LiveMatchState` (the accumulated rounds) plus a pre-match
   `LiveBaselinePack` and produces per-player live-vs-normal deltas and the
   round-by-round map win probability.

The bundled feed is a seeded simulator (`lib/live/simulator.ts`). The engine
never imports the simulator — anything that produces the same records works.

## The contract

All shapes live in `lib/live/types.ts`:

- `LiveRoundPlayerStats` — per player per round: kills, deaths (0/1),
  headshots, damage, `ttfsMs` (round start → first shot; null if never fired),
  `ttkMs` (avg duel conversion for kills this round; null without a kill),
  opening kill/death flags, smokes thrown/missed, flashes thrown,
  teammates flashed.
- `LiveRound` — round number, winner, which team was CT, end reason,
  normalized equipment value per team (0..1), and the 10 player stat lines.
- `LiveBaselinePack` — built pre-match by `buildBaselinePack(teamA, teamB, map)`
  from the historical dataset: per-player expected rating/HS%/TTK/TTFS/ADR,
  utility rates, opening shares, plus the map prior from the series predictor.

## Feeding it from CS2 Game State Integration (GSI)

CS2 can POST authoritative game state to a local HTTP endpoint. Drop a config
like this into `game/csgo/cfg/` on the spectator/GOTV machine:

```
"MajorScope live feed"
{
  "uri" "http://127.0.0.1:4000/ingest"
  "timeout" "1.1"
  "buffer"  "0.1"
  "throttle" "0.5"
  "heartbeat" "10.0"
  "data"
  {
    "map" "1"            // mode, map name, round, score, side
    "round" "1"          // round phase, winner, bomb state
    "allplayers_id" "1"  // requires spectating
    "allplayers_state" "1"
    "allplayers_match_stats" "1"  // kills, deaths, assists per player
    "allplayers_weapons" "1"      // equipment value inputs
  }
}
```

Mapping GSI → `LiveRound`:

| `LiveRound` field | GSI source |
| --- | --- |
| `roundNo`, `winnerId` | `map.round`, `round.win_team` on `round.phase == "over"` |
| `ctTeamId` | `map.team_ct.name` (watch the halftime swap) |
| `endReason` | `round.bomb` / `round.win_team` + elimination inference |
| `equipment` | sum of `allplayers.*.state.equip_value`, normalized by ~$27.5k |
| kills/deaths/damage | per-round diff of `allplayers.*.match_stats` and `state.round_totaldmg` |

GSI does **not** expose shot timestamps or grenade trajectories, so from GSI
alone set `ttfsMs`/`ttkMs` to null (the engine skips null samples) and leave
utility counters at 0, or source those from one of:

- **Demo/GOTV parsing** (e.g. the `demoinfocs-golang` or `demoparser2`
  libraries): `weapon_fire` events give TTFS; `player_death` minus the first
  damage tick of that duel gives TTK; `smokegrenade_detonate` coordinates
  checked against lineup zones give missed smokes; `player_blind` events on
  teammates give team flashes. This is the full-fidelity path.
- **HLTV/bo3.gg scorebot feeds** for score, economy and opening kills only.

## Wiring it up

Replace the simulator in `components/live/LiveTracker.tsx` with a source that
appends rounds to `LiveMatchState` as they finish (e.g. polling your ingest
service or a WebSocket). After each append, call:

```ts
liveWinProbability(state, pack); // -> { pMapA, pRoundA, factors, score }
livePlayerView(state, playerBaseline); // -> per-player live vs normal
```

Nothing else changes: baselines still come from the historical dataset, so the
"performance vs normal" comparisons and the win-probability model behave
identically whether rounds come from the simulator or from a real match.

## Model summary

Per-round win probability starts at the pre-match prior (inverted through a
race-to-13 dynamic program so map prior ↔ round prior are consistent), then
shifts in logit space by live evidence, each factor normalized to [-1, 1] and
ramped in over the first ~8 rounds:

| Factor | Weight | Source |
| --- | --- | --- |
| Performance vs normal | 0.55 | avg live-rating delta vs baselines |
| Opening duels | 0.45 | first-kill differential per round |
| Economy | 0.35 | equipment edge over the last 3 rounds |
| Utility discipline | 0.25 | missed-smoke and team-flash rate differential |

TTFS/TTK/HS% intentionally carry no standalone weights: they are displayed
diagnostics that already express themselves through duels won and the
performance factor — double-counting them makes the model worse, not better.

The map probability is then the race-to-13 DP from the current score, with a
CT-side tilt per remaining round (league CT bias per map) and an overtime
collapse at 12-12.
