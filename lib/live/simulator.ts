/**
 * Seeded round-by-round match simulator — the bundled implementation of a
 * live feed. It emits the same `LiveRound` records a CS2 GSI or demo-parsing
 * adapter would, so the analytics/win-prob layer cannot tell the difference.
 */
import { basePerRoundProb } from "./model";
import type {
  LiveBaselinePack,
  LiveMatchState,
  LiveRound,
  LiveRoundPlayerStats,
  PlayerBaseline,
  RoundEndReason,
} from "./types";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function logistic(x: number) {
  return 1 / (1 + Math.exp(-x));
}
function logit(p: number) {
  const q = Math.min(0.999, Math.max(0.001, p));
  return Math.log(q / (1 - q));
}

const OT_TARGET = 16; // after 12-12, first to 16 (MR6-style overtime)

export class LiveMatchSimulator {
  readonly state: LiveMatchState;
  private readonly rand: () => number;
  private readonly pBase: number;
  private lossStreak: Record<string, number>;
  private prevWinner: string | null = null;

  constructor(
    private readonly pack: LiveBaselinePack,
    seed: number,
    aStartsCT?: boolean,
  ) {
    this.rand = mulberry32(seed);
    this.state = {
      map: pack.map,
      teamAId: pack.teamA.teamId,
      teamBId: pack.teamB.teamId,
      aStartsCT: aStartsCT ?? this.rand() < 0.5,
      rounds: [],
    };
    this.pBase = basePerRoundProb(pack.pPriorA);
    this.lossStreak = { [pack.teamA.teamId]: 0, [pack.teamB.teamId]: 0 };
  }

  get score(): { a: number; b: number } {
    let a = 0;
    let b = 0;
    for (const r of this.state.rounds) {
      if (r.winnerId === this.state.teamAId) a++;
      else b++;
    }
    return { a, b };
  }

  isFinished(): boolean {
    const { a, b } = this.score;
    // MR12: first to 13 unless 12-12, then overtime to OT_TARGET.
    if (a >= 12 && b >= 12) return Math.max(a, b) >= OT_TARGET;
    return a >= 13 || b >= 13;
  }

  private equipmentFor(teamId: string, roundIdx: number): number {
    if (roundIdx === 0 || roundIdx === 12) return 0.25;
    if (this.prevWinner === teamId) return Math.min(1, 0.9 + this.rand() * 0.1);
    const streak = this.lossStreak[teamId];
    const base = streak <= 1 ? 0.35 : streak === 2 ? 0.8 : 0.72;
    return Math.max(0.1, Math.min(1, base + (this.rand() - 0.5) * 0.15));
  }

  /** Play one round; returns null when the map is over. */
  playRound(): LiveRound | null {
    if (this.isFinished()) return null;
    const { pack, state } = this;
    const roundIdx = state.rounds.length;
    const aId = state.teamAId;
    const bId = state.teamBId;
    const firstHalf = roundIdx < 12;
    const aIsCT = roundIdx < 24 ? (firstHalf ? state.aStartsCT : !state.aStartsCT) : roundIdx % 2 === 0;

    const equipA = this.equipmentFor(aId, roundIdx);
    const equipB = this.equipmentFor(bId, roundIdx);
    const sideEdge = (pack.ctBias - 0.5) * 2 * 0.5;
    const pA = logistic(
      logit(this.pBase) + (aIsCT ? sideEdge : -sideEdge) + (equipA - equipB) * 2.2 + (this.rand() - 0.5) * 0.3,
    );
    const aWins = this.rand() < pA;
    const winnerId = aWins ? aId : bId;
    const loserId = aWins ? bId : aId;
    const ctWon = (winnerId === aId) === aIsCT;
    const endReason = this.pickEndReason(ctWon);

    const winners = aWins ? pack.teamA.players : pack.teamB.players;
    const losers = aWins ? pack.teamB.players : pack.teamA.players;
    const closeness = 1 - Math.abs(equipA - equipB);
    const loserKills = Math.min(4, Math.max(0, Math.round(this.rand() * 2.2 + closeness * 2.2 - 0.4)));
    const winnerKills = Math.min(5, 3 + Math.round(this.rand() * 2));

    const stats = new Map<string, LiveRoundPlayerStats>();
    for (const p of [...winners, ...losers]) {
      stats.set(p.playerId, {
        playerId: p.playerId,
        kills: 0,
        deaths: 0,
        headshots: 0,
        damage: 0,
        ttfsMs: null,
        ttkMs: null,
        openingKill: false,
        openingDeath: false,
        smokesThrown: 0,
        smokesMissed: 0,
        flashesThrown: 0,
        teammatesFlashed: 0,
      });
    }

    this.distributeKills(winners, winnerKills, stats);
    this.distributeKills(losers, loserKills, stats);
    this.assignDeaths(losers, winnerKills >= 5 ? 5 : Math.max(winnerKills, loserKills > 2 ? 4 : 3), stats);
    this.assignDeaths(winners, loserKills, stats);
    this.assignOpening(winners, losers, aWins, stats);
    this.throwUtility([...winners, ...losers], stats);
    this.fillTimings([...winners, ...losers], stats);

    this.prevWinner = winnerId;
    this.lossStreak[winnerId] = 0;
    this.lossStreak[loserId] += 1;

    const round: LiveRound = {
      roundNo: roundIdx + 1,
      winnerId,
      ctTeamId: aIsCT ? aId : bId,
      endReason,
      equipment: { [aId]: equipA, [bId]: equipB },
      players: [...stats.values()],
    };
    state.rounds.push(round);
    return round;
  }

  private pickEndReason(ctWon: boolean): RoundEndReason {
    const u = this.rand();
    if (ctWon) return u < 0.6 ? "elimination" : u < 0.78 ? "defuse" : "time";
    return u < 0.55 ? "elimination" : "bomb";
  }

  private weightedPick(players: PlayerBaseline[], weight: (p: PlayerBaseline) => number): PlayerBaseline {
    const ws = players.map((p) => Math.max(0.02, weight(p)));
    const total = ws.reduce((a, b) => a + b, 0);
    let u = this.rand() * total;
    for (let i = 0; i < players.length; i++) {
      u -= ws[i];
      if (u <= 0) return players[i];
    }
    return players[players.length - 1];
  }

  private distributeKills(team: PlayerBaseline[], kills: number, stats: Map<string, LiveRoundPlayerStats>) {
    for (let k = 0; k < kills; k++) {
      const p = this.weightedPick(team, (x) => x.killsPerRound);
      const s = stats.get(p.playerId)!;
      s.kills += 1;
      if (this.rand() < p.hsPct) s.headshots += 1;
      s.damage += 70 + Math.round(this.rand() * 45);
    }
    for (const p of team) {
      const s = stats.get(p.playerId)!;
      s.damage += Math.round(this.rand() * 35); // chip damage without kills
    }
  }

  private assignDeaths(team: PlayerBaseline[], deaths: number, stats: Map<string, LiveRoundPlayerStats>) {
    const pool = [...team];
    const n = Math.min(deaths, 5);
    for (let i = 0; i < n; i++) {
      const p = this.weightedPick(pool, (x) => 1.3 - x.rating * 0.5);
      stats.get(p.playerId)!.deaths = 1;
      pool.splice(pool.indexOf(p), 1);
    }
  }

  private assignOpening(
    winners: PlayerBaseline[],
    losers: PlayerBaseline[],
    _aWins: boolean,
    stats: Map<string, LiveRoundPlayerStats>,
  ) {
    const winnerTeamOpens = this.rand() < 0.62;
    const killerTeam = winnerTeamOpens ? winners : losers;
    const victimTeam = winnerTeamOpens ? losers : winners;
    const killer = this.weightedPick(killerTeam, (x) => x.openingShare + 0.08);
    const victim = this.weightedPick(victimTeam, (x) => x.openingShare + 0.08);
    const ks = stats.get(killer.playerId)!;
    ks.openingKill = true;
    if (ks.kills === 0) {
      ks.kills = 1;
      ks.damage += 100;
      if (this.rand() < killer.hsPct) ks.headshots += 1;
    }
    const vs = stats.get(victim.playerId)!;
    vs.openingDeath = true;
    vs.deaths = 1;
  }

  private throwUtility(players: PlayerBaseline[], stats: Map<string, LiveRoundPlayerStats>) {
    for (const p of players) {
      const s = stats.get(p.playerId)!;
      const pressure = this.lossStreak[p.teamId] >= 2 ? 0.05 : 0;
      if (this.rand() < Math.min(0.95, p.smokesPerRound * 1.6)) {
        s.smokesThrown = 1;
        if (this.rand() < p.smokeMissRate + pressure) s.smokesMissed = 1;
      }
      if (this.rand() < Math.min(0.95, p.flashesPerRound * 1.5)) {
        s.flashesThrown = 1;
        if (this.rand() < p.teamFlashRate + pressure * 0.6) s.teammatesFlashed = 1;
      }
    }
  }

  private fillTimings(players: PlayerBaseline[], stats: Map<string, LiveRoundPlayerStats>) {
    for (const p of players) {
      const s = stats.get(p.playerId)!;
      const fired = s.kills > 0 || this.rand() > 0.12;
      if (fired) s.ttfsMs = Math.max(1500, Math.round(p.ttfsMs * (0.75 + this.rand() * 0.5)));
      if (s.kills > 0) s.ttkMs = Math.max(120, Math.round(p.ttkMs * (0.8 + this.rand() * 0.4)));
    }
  }
}
