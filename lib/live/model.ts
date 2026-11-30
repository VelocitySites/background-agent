/**
 * Live win-probability model and per-player "performance vs normal" engine.
 *
 * The map probability is a race-to-13 dynamic program over a per-round win
 * probability. That per-round probability starts at the pre-match prior and is
 * shifted in logit space by live evidence — the factors research consistently
 * shows carry forward within a map:
 *   - star/roster performance vs their own baselines (rating deltas)
 *   - opening-duel differential (who wins first contact)
 *   - economy differential (recent equipment edge)
 *   - utility discipline (missed smokes, teammates flashed)
 * TTFS/TTK/HS% feed the performance deltas rather than carrying standalone
 * weights: they predict through their effect on duels won.
 */
import type {
  LiveBaselinePack,
  LiveMatchState,
  LiveRound,
  PlayerBaseline,
} from "./types";

export const MAX_REGULATION = 24;
export const WIN_ROUNDS = 13;

function logistic(x: number) {
  return 1 / (1 + Math.exp(-x));
}
function logit(p: number) {
  const q = Math.min(0.999, Math.max(0.001, p));
  return Math.log(q / (1 - q));
}
function clamp(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, x));
}

// ------------------------------------------------------------ player views

export interface LivePlayerView {
  playerId: string;
  nickname: string;
  role: string;
  teamId: string;
  kills: number;
  deaths: number;
  adr: number;
  hsPct: number | null;
  ttkMs: number | null;
  ttfsMs: number | null;
  liveRating: number;
  /** Live rating minus pre-match expectation ("performance vs normal"). */
  dRating: number;
  dHsPct: number | null;
  dTtkMs: number | null;
  dTtfsMs: number | null;
  smokesThrown: number;
  smokesMissed: number;
  flashesThrown: number;
  teammatesFlashed: number;
  openingKills: number;
  openingDeaths: number;
}

/** Simplified live rating from box-score aggregates (HLTV-style approximation). */
export function approxRating(kpr: number, dpr: number, adr: number): number {
  return 0.49 + 0.75 * kpr - 0.6 * (dpr - 0.65) + 0.002 * (adr - 75);
}

export function livePlayerView(state: LiveMatchState, base: PlayerBaseline): LivePlayerView {
  const n = state.rounds.length;
  let kills = 0, deaths = 0, damage = 0, headshots = 0;
  let ttkSum = 0, ttkN = 0, ttfsSum = 0, ttfsN = 0;
  let smokesThrown = 0, smokesMissed = 0, flashesThrown = 0, teammatesFlashed = 0;
  let openingKills = 0, openingDeaths = 0;
  for (const r of state.rounds) {
    const p = r.players.find((x) => x.playerId === base.playerId);
    if (!p) continue;
    kills += p.kills;
    deaths += p.deaths;
    damage += p.damage;
    headshots += p.headshots;
    if (p.ttkMs !== null) {
      ttkSum += p.ttkMs * p.kills;
      ttkN += p.kills;
    }
    if (p.ttfsMs !== null) {
      ttfsSum += p.ttfsMs;
      ttfsN += 1;
    }
    smokesThrown += p.smokesThrown;
    smokesMissed += p.smokesMissed;
    flashesThrown += p.flashesThrown;
    teammatesFlashed += p.teammatesFlashed;
    if (p.openingKill) openingKills++;
    if (p.openingDeath) openingDeaths++;
  }
  const adr = n > 0 ? damage / n : 0;
  const hsPct = kills > 0 ? headshots / kills : null;
  const ttkMs = ttkN > 0 ? ttkSum / ttkN : null;
  const ttfsMs = ttfsN > 0 ? ttfsSum / ttfsN : null;
  const liveRating = n > 0 ? approxRating(kills / n, deaths / n, adr) : base.rating;
  return {
    playerId: base.playerId,
    nickname: base.nickname,
    role: base.role,
    teamId: base.teamId,
    kills,
    deaths,
    adr,
    hsPct,
    ttkMs,
    ttfsMs,
    liveRating,
    dRating: n > 0 ? liveRating - base.rating : 0,
    dHsPct: hsPct !== null ? hsPct - base.hsPct : null,
    dTtkMs: ttkMs !== null ? ttkMs - base.ttkMs : null,
    dTtfsMs: ttfsMs !== null ? ttfsMs - base.ttfsMs : null,
    smokesThrown,
    smokesMissed,
    flashesThrown,
    teammatesFlashed,
    openingKills,
    openingDeaths,
  };
}

// --------------------------------------------------------------- factors

export interface LiveFactors {
  /** All normalized to roughly [-1, 1]; positive favors team A. */
  performance: number;
  openingDuels: number;
  economy: number;
  utility: number;
  /** 0..1 — how much live evidence has accumulated. */
  rampIn: number;
}

export function score(state: LiveMatchState): { a: number; b: number } {
  let a = 0;
  let b = 0;
  for (const r of state.rounds) {
    if (r.winnerId === state.teamAId) a++;
    else b++;
  }
  return { a, b };
}

export function liveFactors(state: LiveMatchState, pack: LiveBaselinePack): LiveFactors {
  const n = state.rounds.length;
  const rampIn = Math.min(1, n / 8);
  if (n === 0) return { performance: 0, openingDuels: 0, economy: 0, utility: 0, rampIn: 0 };

  const teamAgg = (players: PlayerBaseline[]) => {
    let dRating = 0, smokes = 0, missed = 0, flashes = 0, teamFlashed = 0, open = 0;
    for (const b of players) {
      const v = livePlayerView(state, b);
      dRating += v.dRating;
      smokes += v.smokesThrown;
      missed += v.smokesMissed;
      flashes += v.flashesThrown;
      teamFlashed += v.teammatesFlashed;
      open += v.openingKills;
    }
    return {
      dRating: dRating / players.length,
      missRate: smokes > 0 ? missed / smokes : 0,
      teamFlashRate: flashes > 0 ? teamFlashed / flashes : 0,
      openings: open,
    };
  };
  const A = teamAgg(pack.teamA.players);
  const B = teamAgg(pack.teamB.players);

  const recent = state.rounds.slice(-3);
  let econ = 0;
  for (const r of recent) {
    econ += (r.equipment[state.teamAId] ?? 0.5) - (r.equipment[state.teamBId] ?? 0.5);
  }
  econ /= Math.max(recent.length, 1);

  return {
    performance: clamp((A.dRating - B.dRating) / 0.35, -1, 1),
    openingDuels: clamp((A.openings - B.openings) / Math.max(n, 1) / 0.3, -1, 1),
    economy: clamp(econ / 0.5, -1, 1),
    utility: clamp(
      (B.missRate - A.missRate) / 0.2 * 0.6 + (B.teamFlashRate - A.teamFlashRate) / 0.12 * 0.4,
      -1,
      1,
    ),
    rampIn,
  };
}

// ------------------------------------------------- win probability (race DP)

/** Race-to-13 with a per-round-index win probability; OT collapses to pOT. */
function raceWin(
  a: number,
  b: number,
  pRoundAt: (roundIdx: number) => number,
  pOT: number,
  memo: Map<string, number>,
): number {
  if (a >= WIN_ROUNDS) return 1;
  if (b >= WIN_ROUNDS) return 0;
  if (a === 12 && b === 12) return pOT;
  const key = `${a},${b}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  const p = pRoundAt(a + b);
  const v = p * raceWin(a + 1, b, pRoundAt, pOT, memo) + (1 - p) * raceWin(a, b + 1, pRoundAt, pOT, memo);
  memo.set(key, v);
  return v;
}

/** Invert the prior: find the flat per-round prob whose race equals pPriorA. */
export function basePerRoundProb(pPriorA: number): number {
  let lo = 0.2;
  let hi = 0.8;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const mapped = raceWin(0, 0, () => mid, mid, new Map());
    if (mapped < pPriorA) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const WEIGHTS = { performance: 0.55, openingDuels: 0.45, economy: 0.35, utility: 0.25 };

/**
 * P(team A wins the map) given the current live state.
 * Also returns the blended per-round probability and the factors for display.
 */
export function liveWinProbability(
  state: LiveMatchState,
  pack: LiveBaselinePack,
): { pMapA: number; pRoundA: number; factors: LiveFactors; score: { a: number; b: number } } {
  const s = score(state);
  const factors = liveFactors(state, pack);
  const pBase = basePerRoundProb(pack.pPriorA);
  const liveShift =
    factors.rampIn *
    (WEIGHTS.performance * factors.performance +
      WEIGHTS.openingDuels * factors.openingDuels +
      WEIGHTS.economy * factors.economy +
      WEIGHTS.utility * factors.utility);
  const pRoundA = logistic(logit(pBase) + liveShift);

  // Side awareness: CT-favoured maps tilt each remaining round by who is CT.
  const sideEdge = (pack.ctBias - 0.5) * 2 * 0.5; // logit-space tilt
  const aStartsCT = state.aStartsCT;
  const pRoundAt = (roundIdx: number) => {
    const firstHalf = roundIdx < 12;
    const aIsCT = firstHalf ? aStartsCT : !aStartsCT;
    return logistic(logit(pRoundA) + (aIsCT ? sideEdge : -sideEdge));
  };
  const pOT = logistic(logit(pRoundA) * 1.6);
  const pMapA = raceWin(s.a, s.b, pRoundAt, pOT, new Map());
  return { pMapA, pRoundA, factors, score: s };
}
