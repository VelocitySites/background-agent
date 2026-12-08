import { discoverEdges } from "./anomaly.ts";
import { assessLive } from "./assess.ts";
import { buildBaselines, type BaselineIndex } from "./baseline.ts";
import { americanFromDecimal, impliedProbability } from "./odds.ts";
import { discoverPlayerEdges } from "./player.ts";
import { plantedHistory, playerMarketHistory } from "./synthetic.ts";
import type { HistoricalGame, PlayerEdge, StateEdge } from "./types.ts";

const MATCH_END = 14 * 60;
const LANE_SCRIPT = [
  { t: 0, cs: 0, gold: 0, kills: 0 },
  { t: 8 * 60, cs: 72, gold: 200, kills: 0 },
  { t: 9 * 60 + 30, cs: 100, gold: 650, kills: 1 },
  { t: 10 * 60, cs: 130, gold: 2000, kills: 4 },
  { t: MATCH_END, cs: 200, gold: 2800, kills: 6 },
];

export type BoardPatch = {
  restart?: boolean;
  mode?: "replay" | "desk";
  running?: boolean;
  speed?: number;
  hideDecimal?: number;
  opponentDecimal?: number;
  gameTimeSec?: number;
  cs?: number;
  goldDiff?: number;
  killDiff?: number;
};

export type Opportunity = {
  id: string;
  clock: string;
  kind: string;
  title: string;
  detail: string;
  ourWinRate: number;
  bookImplied: number;
  edge: number;
  hideDecimal: number;
  opponentDecimal: number;
  shareText: string;
};

export type ReviewCard = {
  id: string;
  when: string;
  title: string;
  body: string;
  mark: string;
};

export type BoardView = {
  mode: "replay" | "desk";
  running: boolean;
  speed: number;
  gameTimeSec: number;
  clock: string;
  status: "Live" | "Paused" | "Final" | "Desk";
  cs: number;
  goldDiff: number;
  killDiff: number;
  hold: number;
  teams: Array<{
    id: "hide" | "chovy";
    name: string;
    champion: string;
    side: string;
    decimal: number;
    american: string;
    implied: number;
  }>;
  hero: {
    title: string;
    detail: string;
    ourWinRate: number;
    bookImplied: number;
    edge: number;
    shareText: string;
  } | null;
  opportunities: Opportunity[];
  review: ReviewCard[];
};

type Frame = { cs: number; gold: number; kills: number };

/** Hide's Azir games, with the fast ones also ahead in gold and kills. */
export function broadcastHistory(): HistoricalGame[] {
  return plantedHistory().map((game) => {
    if (game.cohort.supportChampionId !== "Rakan") return { ...game };
    const fast = (game.csByMinute[10] ?? 0) >= 120;
    const length = game.csByMinute.length;
    return {
      ...game,
      opponentChampionId: "Orianna",
      goldDiffByMinute: Array.from({ length }, () => (fast ? 2000 : 0)),
      killDiffByMinute: Array.from({ length }, () => (fast ? 4 : 0)),
    };
  });
}

export function frameAt(gameTimeSec: number): Frame {
  const t = Math.max(0, Math.min(MATCH_END, gameTimeSec));
  let previous = LANE_SCRIPT[0] as (typeof LANE_SCRIPT)[number];
  for (const point of LANE_SCRIPT) {
    if (t <= point.t) {
      const span = point.t - previous.t;
      const portion = span === 0 ? 1 : (t - previous.t) / span;
      return {
        cs: Math.round(previous.cs + (point.cs - previous.cs) * portion),
        gold: Math.round(previous.gold + (point.gold - previous.gold) * portion),
        kills: Math.round(previous.kills + (point.kills - previous.kills) * portion),
      };
    }
    previous = point;
  }
  return { cs: previous.cs, gold: previous.gold, kills: previous.kills };
}

export function formatClock(gameTimeSec: number): string {
  const total = Math.max(0, Math.floor(gameTimeSec));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatAmerican(decimal: number): string {
  const price = americanFromDecimal(decimal);
  return price > 0 ? `+${price}` : String(price);
}

export function createBoard(now = Date.now()): BoardSession {
  return new BoardSession(now);
}

export class BoardSession {
  private mode: "replay" | "desk" = "replay";
  private running = true;
  private speed = 20;
  private gameTimeSec = 6 * 60;
  private lastWall: number;
  private holdClock = false;
  private hideDecimal = 1.67;
  private opponentDecimal = 2.25;
  private desk: Frame = { cs: 90, gold: 0, kills: 0 };
  private opportunities: Opportunity[] = [];
  private open = new Set<string>();
  private sequence = 0;
  private readonly index: BaselineIndex;
  private readonly review: ReviewCard[];

  constructor(now: number) {
    this.lastWall = now;
    this.index = buildBaselines(broadcastHistory());
    this.review = reviewLibrary();
  }

  advance(now: number): void {
    if (this.holdClock) {
      this.holdClock = false;
      this.lastWall = now;
    } else if (this.running && this.mode === "replay") {
      const elapsed = Math.max(0, (now - this.lastWall) / 1000);
      this.lastWall = now;
      this.gameTimeSec = Math.min(MATCH_END, this.gameTimeSec + elapsed * this.speed);
      if (this.gameTimeSec >= MATCH_END) this.running = false;
    } else {
      this.lastWall = now;
    }
  }

  apply(patch: BoardPatch): void {
    if (patch.restart) {
      this.mode = "replay";
      this.running = true;
      this.gameTimeSec = 6 * 60;
      this.opportunities = [];
      this.open.clear();
      this.holdClock = true;
    }
    if (patch.mode === "desk" || patch.mode === "replay") this.mode = patch.mode;
    if (patch.running != null) this.running = patch.running;
    if (patch.speed != null) this.speed = clamp(patch.speed, 1, 120);
    if (patch.hideDecimal != null) this.hideDecimal = parseDecimal(patch.hideDecimal);
    if (patch.opponentDecimal != null) this.opponentDecimal = parseDecimal(patch.opponentDecimal);
    if (patch.gameTimeSec != null) this.gameTimeSec = clamp(patch.gameTimeSec, 0, MATCH_END);
    if (patch.cs != null) this.desk.cs = clamp(patch.cs, 0, 500);
    if (patch.goldDiff != null) this.desk.gold = clamp(patch.goldDiff, -20000, 20000);
    if (patch.killDiff != null) this.desk.kills = clamp(patch.killDiff, -20, 30);
    if (this.mode === "desk") this.running = false;
  }

  view(): BoardView {
    const frame = this.mode === "desk" ? this.desk : frameAt(this.gameTimeSec);
    const assessment = assessLive(this.index, {
      playerId: "hide-on-bush",
      championId: "Azir",
      supportChampionId: "Rakan",
      opponentChampionId: "Orianna",
      gameTimeSec: this.gameTimeSec,
      cs: frame.cs,
      goldDiff: frame.gold,
      killDiff: frame.kills,
      odds: { decimal: this.hideDecimal },
    });
    this.syncTape(assessment);
    const best = assessment.best;
    const hideImplied = impliedProbability({ decimal: this.hideDecimal });
    const chovyImplied = impliedProbability({ decimal: this.opponentDecimal });
    return {
      mode: this.mode,
      running: this.running,
      speed: this.speed,
      gameTimeSec: this.gameTimeSec,
      clock: formatClock(this.gameTimeSec),
      status: this.status(),
      cs: frame.cs,
      goldDiff: frame.gold,
      killDiff: frame.kills,
      hold: hideImplied + chovyImplied - 1,
      teams: [
        team("hide", "Hide", "Azir", "Blue", this.hideDecimal, hideImplied),
        team("chovy", "Chovy", "Orianna", "Red", this.opponentDecimal, chovyImplied),
      ],
      hero: best?.edge == null ? null : heroFrom(best, this.hideDecimal, this.opponentDecimal, this.gameTimeSec),
      opportunities: this.opportunities,
      review: this.review,
    };
  }

  private status(): BoardView["status"] {
    if (this.mode === "desk") return "Desk";
    if (this.gameTimeSec >= MATCH_END) return "Final";
    return this.running ? "Live" : "Paused";
  }

  private syncTape(assessment: ReturnType<typeof assessLive>): void {
    const active = [
      ...assessment.state.filter((edge) => edge.actionable && edge.edge != null),
      ...(assessment.player.actionable && assessment.player.edge != null ? [assessment.player] : []),
    ];
    const kinds = new Set<string>(active.map((edge) => edge.kind));
    for (const edge of active) {
      if (this.open.has(edge.kind)) continue;
      this.open.add(edge.kind);
      this.sequence += 1;
      this.opportunities.unshift(
        opportunityFrom(edge, this.sequence, this.gameTimeSec, this.hideDecimal, this.opponentDecimal),
      );
    }
    for (const kind of this.open) {
      if (!kinds.has(kind)) this.open.delete(kind);
    }
  }
}

function reviewLibrary(): ReviewCard[] {
  const during = discoverEdges(buildBaselines(broadcastHistory()), 10)
    .filter((row) => row.actionable)
    .map((row) => ({
      id: `pace-${row.cohort.supportChampionId}`,
      when: "During a game",
      title: `${displayName(row.cohort.playerId)} on ${row.cohort.championId} with ${row.cohort.supportChampionId}`,
      body: `When he is 30 or more CS ahead of his usual ${Math.round(row.expectedCs)} at 10:00, similar games won ${percent(row.conditionalWinRate)}. His normal pace won ${percent(row.normalWinRate)}.`,
      mark: `${signedPoints(row.lift)} vs his normal pace`,
    }));
  const before = discoverPlayerEdges(buildBaselines(playerMarketHistory())).map((edge) => ({
    id: `player-${edge.playerId}-${edge.championId}`,
    when: "Before the game",
    title: `${displayName(edge.playerId)} on ${edge.championId}`,
    body: `His own record beats other ${edge.championId} players (${percent(edge.championPublicWinRate ?? 0)}). ${edge.wins} of ${edge.sampleSize} of his games on this champion won.`,
    mark: `${signedPoints(edge.edge ?? 0)} vs other players`,
  }));
  return [...before, ...during];
}

function team(
  id: "hide" | "chovy",
  name: string,
  champion: string,
  side: string,
  decimal: number,
  implied: number,
): BoardView["teams"][number] {
  return { id, name, champion, side, decimal, american: formatAmerican(decimal), implied };
}

function heroFrom(edge: StateEdge | PlayerEdge, hideDecimal: number, opponentDecimal: number, gameTimeSec: number) {
  const bookImplied = edge.impliedProbability ?? impliedProbability({ decimal: hideDecimal });
  return {
    title: titleFor(edge),
    detail: detailFor(edge),
    ourWinRate: edge.shrunkWinRate,
    bookImplied,
    edge: edge.edge ?? 0,
    shareText: shareText({
      clock: formatClock(gameTimeSec),
      title: titleFor(edge),
      detail: detailFor(edge),
      ourWinRate: edge.shrunkWinRate,
      bookImplied,
      edge: edge.edge ?? 0,
      hideDecimal,
      opponentDecimal,
    }),
  };
}

function opportunityFrom(
  edge: StateEdge | PlayerEdge,
  sequence: number,
  gameTimeSec: number,
  hideDecimal: number,
  opponentDecimal: number,
): Opportunity {
  const bookImplied = edge.impliedProbability ?? impliedProbability({ decimal: hideDecimal });
  const title = titleFor(edge);
  const detail = detailFor(edge);
  const edgeSize = edge.edge ?? 0;
  return {
    id: `${edge.kind}-${sequence}`,
    clock: formatClock(gameTimeSec),
    kind: edge.kind,
    title,
    detail,
    ourWinRate: edge.shrunkWinRate,
    bookImplied,
    edge: edgeSize,
    hideDecimal,
    opponentDecimal,
    shareText: shareText({
      clock: formatClock(gameTimeSec),
      title,
      detail,
      ourWinRate: edge.shrunkWinRate,
      bookImplied,
      edge: edgeSize,
      hideDecimal,
      opponentDecimal,
    }),
  };
}

export function shareText(input: {
  clock: string;
  title: string;
  detail: string;
  ourWinRate: number;
  bookImplied: number;
  edge: number;
  hideDecimal: number;
  opponentDecimal: number;
}): string {
  return [
    `Hide vs Chovy · ${input.clock}`,
    input.title,
    input.detail,
    `Our read: ${percent(input.ourWinRate)} to win from here.`,
    `Hide's team is ${input.hideDecimal.toFixed(2)} (${formatAmerican(input.hideDecimal)}), book implies ${percent(input.bookImplied)}.`,
    `Edge: ${signedPoints(input.edge)}.`,
    `Chovy's team is ${input.opponentDecimal.toFixed(2)} (${formatAmerican(input.opponentDecimal)}).`,
    "Historical read from similar games. Not a placed bet.",
  ].join("\n");
}

function titleFor(edge: StateEdge | PlayerEdge): string {
  if (edge.kind === "cs") return "Creep score is ahead of his usual pace";
  if (edge.kind === "gold-diff") return "Gold lead is ahead of his usual game";
  if (edge.kind === "kill-diff") return "He has more kills than usual by now";
  return "His record is priced better than the book";
}

function detailFor(edge: StateEdge | PlayerEdge): string {
  if (edge.kind === "player") {
    return `${edge.wins} of ${edge.sampleSize} similar games won.`;
  }
  const unit = edge.kind === "cs" ? "CS" : edge.kind === "gold-diff" ? "gold" : "kills";
  const sign = edge.ahead >= 0 ? "+" : "";
  return `${sign}${Math.round(edge.ahead)} ${unit} versus his usual ${Math.round(edge.expected)} — ${edge.wins} of ${edge.sampleSize} similar games won.`;
}

function parseDecimal(value: number): number {
  if (!Number.isFinite(value) || value <= 1 || value > 50) {
    throw new Error("Decimal odds must be greater than 1 and at most 50");
  }
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) throw new Error("Expected a number");
  return Math.min(max, Math.max(min, value));
}

function displayName(playerId: string): string {
  if (playerId === "hide-on-bush") return "Hide";
  if (playerId === "chovy") return "Chovy";
  return playerId;
}

function percent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function signedPoints(edge: number): string {
  const points = edge * 100;
  const rounded = Math.abs(points).toFixed(1);
  return `${points >= 0 ? "+" : "-"}${rounded} pts`;
}
