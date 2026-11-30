# MajorScope — CS2 Major Analytics & Prediction

Analytics dashboard for the **PGL Singapore Major 2026**: map-specific player performance,
form direction, veto/map-pool modelling, per-map role tracking and BO3 series prediction.

## What it answers

- **Player stats with map-change differences** — headshot %, time-to-kill (avg won-duel
  conversion, ms), ADR, K/D and rating per player, broken out per map with deltas vs the
  player's own all-map baseline (e.g. how donk's HS% and TTK shift from Mirage to Nuke).
- **Directionality** — per-series rating time series over the tracked window with an OLS
  slope per 30 days, classified as trending **up / down / flat**; team-level round-share
  form trends; a league-wide "form watch" board of risers and fallers.
- **Map pools & vetoes** — per-team pick/ban/first-ban rates and win rates per map.
  **Permaban detection** flags maps a team first-bans in ≥60% of series (the "we don't
  practice this map" tell, e.g. FaZe never playing Ancient).
- **Who plays where** — per map, each player's scouted CT position (e.g. *B anchor* on
  Mirage) and T-side job, plus observed entry behaviour from the data: share of the team's
  opening attempts, A/B-site split, and entry success rate.
- **Series prediction** — simulates the full BO3 veto from both teams' historical habits
  (ban/pick frequencies, strengths), then per predicted map computes a win probability from
  historical map strength + current per-player form, yielding 2-0 / 2-1 / 1-2 / 0-2
  probabilities and projected per-player stat lines (rating, kills, HS%, TTK) on each map.
- **Synergies & spillover** — maps are split by whether a player ran *hot* or *cold* vs his
  own baseline (rating ±0.12, with the TTK/TTFS/HS% signature of hot maps shown). From that:
  team win rate hot vs cold (dependency), each teammate's rating lift when he's hot (5×5
  synergy matrix per team), and opponent suppression (how far the other five fall below
  their own baselines). The live tracker's *synergy watch* applies the same profiles in
  real time: when someone is running above/below normal mid-map, it shows what that has
  historically meant for his team's win rate, his best-coupled teammate and the opponents.
  All of it labelled for what it is — correlation over the window, not causation.
- **Live tracking** (`/live`) — round-by-round in-map analysis: time to first shot, time to
  kill, HS%, missed smokes/team flashes and per-player performance-vs-normal deltas against
  pre-match baselines, feeding a live map win probability (race-to-13 DP over a per-round
  probability shifted by performance, opening-duel, economy and utility-discipline factors).
  Driven by a seeded replayable simulator behind a feed-agnostic `LiveRound` contract — see
  `docs/live-ingestion.md` for wiring CS2 Game State Integration or demo parsing instead.

## Pages

| Route | Content |
| --- | --- |
| `/` | Event overview: team grid with form + permabans, risers/fallers, dependency watch |
| `/players` | Sortable all-player index (rating, K/D, HS%, TTK, TTFS, form) |
| `/teams/[id]` | Map pool, permaban callout, recent results, synergy matrix, "who plays where" |
| `/players/[id]` | Stat cards, trend chart, recent maps, map-by-map deltas, impact/synergy |
| `/matchup?a=&b=` | Full BO3 prediction: veto walk-through, H2H history, map win probs, lines |
| `/live?a=&b=&map=&seed=` | Live tracker: win-prob chart, model factors, live-vs-normal tiles |
| `/maps` | League map meta: play/pick/ban volume, strongest teams, permabanners |

## Data

The bundled dataset (`data/dataset.json`, regenerate with `npm run generate-data`) is a
**seeded, deterministic simulation** of ~3 months (Sep–Nov 2026) of tier-1 results for the
16 attending teams — live HLTV scraping is Cloudflare-gated, so the app ships with
realistic sample data instead. Crucially, **every number in the UI is derived from
match-level records** (series, vetoes, per-map box scores defined in `lib/types.ts`), not
hard-coded aggregates: permabans are detected from veto logs, trends are regressed from
dated series, projections blend per-map samples with shrinkage. To go live, replace the
generator with an ingestion pipeline (HLTV / bo3.gg / demo parsing) that emits the same
`Dataset` shape — the analytics and UI need no changes.

## Model notes

- **Shrinkage**: per-map player stats are blended toward the player's overall baseline with
  weight `n/(n+4)`; team map win rates toward 50% with a 4-map prior — small samples don't scream.
- **Veto simulation**: standard BO3 order (A ban, B ban, A pick, B pick, B ban, A ban,
  decider). Each step scores remaining maps from the acting team's first-ban/ban/pick rates
  and both teams' map strengths; softmax yields the per-step confidence shown in the UI.
- **Map win probability**: logistic over the difference of (historical map strength,
  form-adjusted average team rating on that map), plus a head-to-head shift shrunk by
  sample size (`n/(n+4)`, capped) so two lopsided meetings nudge rather than dominate.
- **Form adjustment**: 60% of (recent 5-series average − window average), applied to
  projected rating/ADR/TTK.

## Run

```bash
npm install
npm run generate-data   # optional; dataset is committed
npm run dev             # http://localhost:3000
npm run typecheck && npm run build
```
