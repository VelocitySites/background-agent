/**
 * Generates the bundled sample dataset: ~3 months of match history (series,
 * vetoes, per-map per-player box scores) for the 16 teams attending the
 * PGL Singapore Major 2026.
 *
 * Deterministic (seeded PRNG) so the dataset is reproducible. Run with:
 *   npm run generate-data
 *
 * The output conforms to `Dataset` in lib/types.ts — replace this script with
 * a real ingestion pipeline (HLTV / bo3.gg / demo parsing) to go live.
 */
import fs from "node:fs";
import path from "node:path";
import {
  Dataset,
  MapName,
  MAPS,
  MapResult,
  Player,
  PlayerMapLine,
  Role,
  Series,
  Team,
  VetoAction,
} from "../lib/types";

// ---------------------------------------------------------------- rng utils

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

const rand = mulberry32(0xc52026);

function normal(mean = 0, sd = 1): number {
  const u = Math.max(rand(), 1e-9);
  const v = Math.max(rand(), 1e-9);
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function clamp(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, x));
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ------------------------------------------------------------ team configs

interface PlayerSpec {
  nickname: string;
  role: Role;
  /** 0..1 raw skill. */
  skill: number;
  /** Baseline headshot share of kills (role-dependent). */
  hsBase: number;
  /** Baseline duel time-to-kill in ms. */
  ttkBase: number;
  /** Rating points gained(+)/lost(-) across the 90-day window (form). */
  formSlope: number;
  /** T-side entry attempt rate relative to role norm, 0..1. */
  aggression: number;
}

interface TeamSpec {
  id: string;
  name: string;
  shortName: string;
  region: string;
  seed: number;
  /** Overall team strength 0..1. */
  strength: number;
  /** Per-map strength 0..1 (drives both veto behaviour and results). */
  maps: Record<MapName, number>;
  /** Map this team bans at nearly every opportunity. */
  permaban?: MapName;
  /** Team-wide form slope added to every player's. */
  teamForm: number;
  players: PlayerSpec[];
}

const P = (
  nickname: string,
  role: Role,
  skill: number,
  formSlope = 0,
  aggression = 0.5,
): PlayerSpec => {
  const hsByRole: Record<Role, number> = {
    AWP: 0.31,
    Entry: 0.56,
    Lurker: 0.52,
    Support: 0.5,
    IGL: 0.47,
    Rifler: 0.55,
  };
  const ttkByRole: Record<Role, number> = {
    AWP: 340,
    Entry: 520,
    Lurker: 560,
    Support: 590,
    IGL: 600,
    Rifler: 540,
  };
  return {
    nickname,
    role,
    skill,
    hsBase: hsByRole[role] + normal(0, 0.02),
    ttkBase: ttkByRole[role] + normal(0, 18),
    formSlope,
    aggression,
  };
};

const M = (
  ancient: number,
  anubis: number,
  dust2: number,
  inferno: number,
  mirage: number,
  nuke: number,
  train: number,
): Record<MapName, number> => ({ ancient, anubis, dust2, inferno, mirage, nuke, train });

const TEAM_SPECS: TeamSpec[] = [
  {
    id: "vitality", name: "Team Vitality", shortName: "VIT", region: "Europe", seed: 1,
    strength: 0.92, maps: M(0.72, 0.6, 0.68, 0.85, 0.8, 0.78, 0.62), teamForm: 0.02,
    players: [
      P("ZywOo", "AWP", 0.98, 0.04, 0.45),
      P("apEX", "IGL", 0.55, -0.04, 0.75),
      P("flameZ", "Entry", 0.78, 0.06, 0.9),
      P("mezii", "Support", 0.68, 0.02, 0.35),
      P("ropz", "Lurker", 0.88, 0.0, 0.3),
    ],
  },
  {
    id: "spirit", name: "Team Spirit", shortName: "SPI", region: "Europe", seed: 2,
    strength: 0.9, maps: M(0.68, 0.72, 0.78, 0.65, 0.76, 0.7, 0.3), permaban: "train", teamForm: 0.05,
    players: [
      P("donk", "Entry", 0.97, 0.2, 0.95),
      P("sh1ro", "AWP", 0.9, 0.02, 0.3),
      P("chopper", "IGL", 0.52, -0.02, 0.6),
      P("zont1x", "Rifler", 0.74, 0.08, 0.55),
      P("magixx", "Support", 0.62, 0.0, 0.4),
    ],
  },
  {
    id: "mongolz", name: "The MongolZ", shortName: "TMZ", region: "Asia", seed: 3,
    strength: 0.87, maps: M(0.7, 0.74, 0.4, 0.72, 0.78, 0.68, 0.58), permaban: "dust2", teamForm: 0.08,
    players: [
      P("Senzu", "AWP", 0.84, 0.1, 0.4),
      P("bLitz", "IGL", 0.7, 0.04, 0.65),
      P("mzinho", "Entry", 0.76, 0.12, 0.92),
      P("Techno", "Support", 0.72, 0.06, 0.45),
      P("910", "Lurker", 0.86, 0.15, 0.5),
    ],
  },
  {
    id: "mouz", name: "MOUZ", shortName: "MOUZ", region: "Europe", seed: 4,
    strength: 0.85, maps: M(0.74, 0.66, 0.7, 0.72, 0.75, 0.35, 0.66), permaban: "nuke", teamForm: -0.02,
    players: [
      P("torzsi", "AWP", 0.85, 0.0, 0.35),
      P("Brollan", "IGL", 0.72, -0.03, 0.6),
      P("xertioN", "Entry", 0.79, 0.05, 0.88),
      P("Jimpphat", "Rifler", 0.81, 0.07, 0.6),
      P("Spinx", "Support", 0.73, -0.06, 0.45),
    ],
  },
  {
    id: "faze", name: "FaZe Clan", shortName: "FAZE", region: "Europe", seed: 5,
    strength: 0.82, maps: M(0.22, 0.6, 0.72, 0.7, 0.74, 0.68, 0.62), permaban: "ancient", teamForm: -0.08,
    players: [
      P("broky", "AWP", 0.84, -0.04, 0.4),
      P("karrigan", "IGL", 0.45, -0.1, 0.65),
      P("rain", "Entry", 0.7, -0.12, 0.9),
      P("frozen", "Rifler", 0.85, 0.03, 0.55),
      P("EliGE", "Support", 0.74, -0.08, 0.5),
    ],
  },
  {
    id: "navi", name: "Natus Vincere", shortName: "NAVI", region: "Europe", seed: 6,
    strength: 0.81, maps: M(0.7, 0.62, 0.3, 0.72, 0.68, 0.71, 0.64), permaban: "dust2", teamForm: 0.0,
    players: [
      P("w0nderful", "AWP", 0.83, 0.1, 0.35),
      P("Aleksib", "IGL", 0.48, -0.02, 0.55),
      P("iM", "Entry", 0.72, -0.05, 0.85),
      P("b1t", "Rifler", 0.84, 0.04, 0.5),
      P("jL", "Support", 0.76, 0.02, 0.55),
    ],
  },
  {
    id: "falcons", name: "Team Falcons", shortName: "FLC", region: "Europe", seed: 7,
    strength: 0.83, maps: M(0.66, 0.64, 0.74, 0.72, 0.76, 0.66, 0.5), teamForm: 0.03,
    players: [
      P("m0NESY", "AWP", 0.93, 0.08, 0.45),
      P("kyxsan", "IGL", 0.5, 0.0, 0.55),
      P("kyousuke", "Entry", 0.77, 0.18, 0.92),
      P("NiKo", "Rifler", 0.9, -0.05, 0.6),
      P("TeSeS", "Support", 0.71, 0.0, 0.45),
    ],
  },
  {
    id: "g2", name: "G2 Esports", shortName: "G2", region: "Europe", seed: 8,
    strength: 0.8, maps: M(0.68, 0.6, 0.7, 0.66, 0.72, 0.62, 0.55), teamForm: -0.03,
    players: [
      P("HeavyGod", "AWP", 0.82, 0.05, 0.4),
      P("Snax", "IGL", 0.58, -0.06, 0.5),
      P("malbsMd", "Entry", 0.78, 0.02, 0.88),
      P("huNter-", "Rifler", 0.76, -0.08, 0.6),
      P("matys", "Support", 0.7, 0.1, 0.5),
    ],
  },
  {
    id: "aurora", name: "Aurora Gaming", shortName: "AUR", region: "Europe", seed: 9,
    strength: 0.78, maps: M(0.64, 0.7, 0.68, 0.62, 0.72, 0.28, 0.56), permaban: "nuke", teamForm: 0.01,
    players: [
      P("woxic", "AWP", 0.78, -0.02, 0.5),
      P("MAJ3R", "IGL", 0.46, 0.0, 0.5),
      P("XANTARES", "Entry", 0.84, -0.04, 0.9),
      P("Wicadia", "Rifler", 0.79, 0.12, 0.6),
      P("jottAAA", "Support", 0.72, 0.06, 0.45),
    ],
  },
  {
    id: "vp", name: "Virtus.pro", shortName: "VP", region: "Europe", seed: 10,
    strength: 0.76, maps: M(0.66, 0.58, 0.62, 0.68, 0.6, 0.7, 0.64), teamForm: 0.0,
    players: [
      P("ICY", "AWP", 0.8, 0.04, 0.4),
      P("electroNic", "IGL", 0.72, -0.03, 0.6),
      P("fame", "Entry", 0.73, 0.03, 0.85),
      P("FL1T", "Rifler", 0.78, 0.02, 0.55),
      P("Perfecto", "Support", 0.6, -0.02, 0.4),
    ],
  },
  {
    id: "furia", name: "FURIA Esports", shortName: "FUR", region: "Americas", seed: 11,
    strength: 0.75, maps: M(0.62, 0.64, 0.66, 0.68, 0.7, 0.6, 0.26), permaban: "train", teamForm: -0.01,
    players: [
      P("molodoy", "AWP", 0.77, 0.09, 0.4),
      P("FalleN", "IGL", 0.55, -0.07, 0.5),
      P("YEKINDAR", "Entry", 0.71, -0.06, 0.95),
      P("yuurih", "Rifler", 0.79, 0.01, 0.55),
      P("KSCERATO", "Lurker", 0.83, 0.0, 0.35),
    ],
  },
  {
    id: "liquid", name: "Team Liquid", shortName: "LIQ", region: "Americas", seed: 12,
    strength: 0.74, maps: M(0.6, 0.62, 0.66, 0.6, 0.64, 0.66, 0.58), teamForm: 0.04,
    players: [
      P("ultimate", "AWP", 0.75, 0.11, 0.45),
      P("siuhy", "IGL", 0.56, 0.02, 0.55),
      P("NertZ", "Entry", 0.76, 0.05, 0.88),
      P("Twistzz", "Rifler", 0.82, 0.06, 0.55),
      P("NAF", "Lurker", 0.74, -0.02, 0.35),
    ],
  },
  {
    id: "astralis", name: "Astralis", shortName: "AST", region: "Europe", seed: 13,
    strength: 0.72, maps: M(0.62, 0.56, 0.6, 0.66, 0.6, 0.68, 0.6), teamForm: -0.05,
    players: [
      P("device", "AWP", 0.82, -0.08, 0.35),
      P("HooXi", "IGL", 0.4, -0.04, 0.5),
      P("jabbi", "Entry", 0.73, 0.02, 0.85),
      P("stavn", "Rifler", 0.8, -0.03, 0.55),
      P("Staehr", "Support", 0.76, 0.05, 0.5),
    ],
  },
  {
    id: "heroic", name: "HEROIC", shortName: "HER", region: "Europe", seed: 14,
    strength: 0.7, maps: M(0.6, 0.24, 0.62, 0.6, 0.64, 0.58, 0.56), permaban: "anubis", teamForm: 0.02,
    players: [
      P("SunPayus", "AWP", 0.78, 0.03, 0.4),
      P("LNZ", "IGL", 0.6, 0.01, 0.6),
      P("yxngstxr", "Entry", 0.72, 0.1, 0.9),
      P("xfl0ud", "Rifler", 0.73, 0.07, 0.55),
      P("nilo", "Support", 0.66, 0.0, 0.45),
    ],
  },
  {
    id: "pain", name: "paiN Gaming", shortName: "PNG", region: "Americas", seed: 15,
    strength: 0.68, maps: M(0.58, 0.6, 0.64, 0.6, 0.66, 0.2, 0.52), permaban: "nuke", teamForm: 0.03,
    players: [
      P("dav1deuS", "AWP", 0.74, 0.08, 0.45),
      P("biguzera", "IGL", 0.62, 0.0, 0.6),
      P("snow", "Entry", 0.7, 0.06, 0.88),
      P("dgt", "Rifler", 0.73, 0.02, 0.55),
      P("nqz", "Support", 0.68, 0.04, 0.45),
    ],
  },
  {
    id: "3dmax", name: "3DMAX", shortName: "3DM", region: "Europe", seed: 16,
    strength: 0.69, maps: M(0.58, 0.6, 0.62, 0.64, 0.3, 0.58, 0.6), permaban: "mirage", teamForm: -0.02,
    players: [
      P("Lucky", "AWP", 0.76, 0.0, 0.4),
      P("bodyy", "IGL", 0.52, -0.03, 0.5),
      P("Ex3rcice", "Entry", 0.74, 0.05, 0.9),
      P("Graviti", "Support", 0.68, 0.01, 0.45),
      P("Djoko", "Rifler", 0.71, -0.01, 0.55),
    ],
  },
];

// ------------------------------------------------------- positions & roles

/** CT-side slots per map, indexed by role. */
const CT_SLOTS: Record<MapName, Record<Role, string>> = {
  mirage: {
    AWP: "Mid / window (AWP)", IGL: "B anchor", Entry: "B short / cat",
    Rifler: "A site anchor", Support: "Connector rotator", Lurker: "A site anchor",
  },
  anubis: {
    AWP: "Mid / canals (AWP)", IGL: "B anchor", Entry: "B connector push",
    Rifler: "A main", Support: "A site / heaven rotator", Lurker: "A main",
  },
  nuke: {
    AWP: "Outside (AWP)", IGL: "Ramp anchor", Entry: "Hut / silo contact",
    Rifler: "A site", Support: "Secret / lower rotator", Lurker: "A site",
  },
  inferno: {
    AWP: "Arch / library (AWP)", IGL: "B site anchor", Entry: "Apartments / short",
    Rifler: "A site (pit/graveyard)", Support: "B second / CT rotator", Lurker: "A site (pit/graveyard)",
  },
  ancient: {
    AWP: "Mid (AWP)", IGL: "B anchor (cave)", Entry: "B short / ramp",
    Rifler: "A site", Support: "Donut / A rotator", Lurker: "A site",
  },
  dust2: {
    AWP: "Mid doors (AWP)", IGL: "B anchor (plat)", Entry: "B tunnels watch",
    Rifler: "A site (car)", Support: "Long A rotator", Lurker: "A site (car)",
  },
  train: {
    AWP: "Ivy / A main (AWP)", IGL: "B anchor (upper)", Entry: "Popdog / showers",
    Rifler: "A site (hell)", Support: "B halls rotator", Lurker: "A site (hell)",
  },
};

const T_JOBS: Record<Role, (aLean: number) => string> = {
  AWP: () => "Mid control / opening picks",
  IGL: () => "Mid-round calls / utility",
  Entry: (aLean) => `First contact (${Math.round(aLean * 100)}% A-side entries)`,
  Rifler: () => "Second man in / trade fragger",
  Support: () => "Flash support / trade",
  Lurker: (aLean) => `Lurk opposite execute (${Math.round((1 - aLean) * 100)}% B lurks)`,
};

// --------------------------------------------------------------- generation

/** Per-map global TTK offsets: open sightline maps reward faster conversions. */
const MAP_TTK_OFFSET: Record<MapName, number> = {
  dust2: -32, train: -14, mirage: 0, ancient: 6, anubis: 10, nuke: 20, inferno: 26,
};

interface Ctx {
  spec: TeamSpec;
  team: Team;
  players: Player[];
  /** per-player per-map rating modifier. */
  mapMod: Record<string, Record<MapName, number>>;
  /** per-player per-map A-side entry lean. */
  aLean: Record<string, Record<MapName, number>>;
  /** per-player per-map ttk modifier. */
  ttkMod: Record<string, Record<MapName, number>>;
}

const START = new Date("2026-09-01T00:00:00Z").getTime();
const END = new Date("2026-11-28T00:00:00Z").getTime();
const DAY = 86400000;
const WINDOW_DAYS = (END - START) / DAY;

function formAt(spec: PlayerSpec, team: TeamSpec, dateMs: number): number {
  const progress = (dateMs - START) / (END - START) - 0.5; // -0.5 .. +0.5
  return (spec.formSlope + team.teamForm) * progress;
}

function buildContexts(): Ctx[] {
  return TEAM_SPECS.map((spec) => {
    const playerIds = spec.players.map((p) => `${spec.id}-${p.nickname.toLowerCase().replace(/[^a-z0-9]/g, "")}`);
    const mapMod: Ctx["mapMod"] = {};
    const aLean: Ctx["aLean"] = {};
    const ttkMod: Ctx["ttkMod"] = {};
    const players: Player[] = spec.players.map((p, i) => {
      const id = playerIds[i];
      mapMod[id] = {} as Record<MapName, number>;
      aLean[id] = {} as Record<MapName, number>;
      ttkMod[id] = {} as Record<MapName, number>;
      const ctPositions = {} as Record<MapName, string>;
      const tAssignments = {} as Record<MapName, string>;
      for (const map of MAPS) {
        mapMod[id][map] = clamp(normal(0, 0.09) + (spec.maps[map] - 0.6) * 0.18, -0.28, 0.28);
        aLean[id][map] = clamp(0.5 + normal(0, 0.18), 0.15, 0.85);
        ttkMod[id][map] = normal(0, 14);
        ctPositions[map] = CT_SLOTS[map][p.role];
        tAssignments[map] = T_JOBS[p.role](aLean[id][map]);
      }
      return { id, nickname: p.nickname, teamId: spec.id, role: p.role, ctPositions, tAssignments };
    });
    const team: Team = {
      id: spec.id, name: spec.name, shortName: spec.shortName,
      region: spec.region, seed: spec.seed, playerIds,
    };
    return { spec, team, players, mapMod, aLean, ttkMod };
  });
}

/** Score a map for a team's ban decision (higher = more likely to ban). */
function banScore(ctx: Ctx, map: MapName): number {
  const perma = ctx.spec.permaban === map ? 3 : 0;
  return perma + (0.75 - ctx.spec.maps[map]) + normal(0, 0.1);
}

function pickScore(ctx: Ctx, map: MapName): number {
  return ctx.spec.maps[map] + normal(0, 0.08);
}

function takeBest(pool: MapName[], score: (m: MapName) => number): MapName {
  let best = pool[0];
  let bestScore = -Infinity;
  for (const m of pool) {
    const s = score(m);
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return best;
}

function runVeto(a: Ctx, b: Ctx, bestOf: 1 | 3): VetoAction[] {
  let pool = [...MAPS];
  const actions: VetoAction[] = [];
  const act = (ctx: Ctx | null, kind: VetoAction["kind"], map: MapName) => {
    actions.push({ teamId: ctx ? ctx.team.id : null, kind, map });
    pool = pool.filter((m) => m !== map);
  };
  if (bestOf === 3) {
    act(a, "ban", takeBest(pool, (m) => banScore(a, m)));
    act(b, "ban", takeBest(pool, (m) => banScore(b, m)));
    act(a, "pick", takeBest(pool, (m) => pickScore(a, m)));
    act(b, "pick", takeBest(pool, (m) => pickScore(b, m)));
    act(b, "ban", takeBest(pool, (m) => banScore(b, m)));
    act(a, "ban", takeBest(pool, (m) => banScore(a, m)));
    act(null, "decider", pool[0]);
  } else {
    const order = [a, b, a, b, a, b];
    for (const ctx of order) act(ctx, "ban", takeBest(pool, (m) => banScore(ctx, m)));
    act(null, "decider", pool[0]);
  }
  return actions;
}

function logistic(x: number) {
  return 1 / (1 + Math.exp(-x));
}

function teamMapPower(ctx: Ctx, map: MapName, dateMs: number): number {
  const form = ctx.spec.players.reduce((s, p) => s + formAt(p, ctx.spec, dateMs), 0) / 5;
  return ctx.spec.strength * 0.55 + ctx.spec.maps[map] * 0.45 + form * 0.35;
}

function playMap(a: Ctx, b: Ctx, map: MapName, dateMs: number): MapResult {
  const pa = teamMapPower(a, map, dateMs);
  const pb = teamMapPower(b, map, dateMs);
  const pWinA = logistic((pa - pb) * 6);
  const aWins = rand() < pWinA;
  const winner = aWins ? a : b;
  const loser = aWins ? b : a;
  const closeness = 1 - Math.abs(pWinA - 0.5) * 2; // 0 stomp .. 1 coinflip
  const ot = rand() < 0.12 * (0.5 + closeness);
  const loserRounds = ot ? 12 + Math.floor(rand() * 3) * 3 : Math.round(clamp(normal(5 + closeness * 5, 2.4), 1, 11));
  const winnerRounds = ot ? loserRounds + (loserRounds === 12 ? 1 : 4 - ((loserRounds - 13) % 3)) : 13;
  // keep OT scores simple & valid: 16-13 style
  const wr = ot ? loserRounds + 4 : winnerRounds;
  const totalRounds = wr + loserRounds;

  const lines: PlayerMapLine[] = [];
  for (const [ctx, won] of [
    [winner, true],
    [loser, false],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      const spec = ctx.spec.players[i];
      const pid = ctx.team.playerIds[i];
      const form = formAt(spec, ctx.spec, dateMs);
      const rating = clamp(
        0.62 + spec.skill * 0.62 + ctx.mapMod[pid][map] + form + (won ? 0.09 : -0.09) + normal(0, 0.13),
        0.35,
        2.3,
      );
      const kpr = clamp(0.18 + rating * 0.52 + normal(0, 0.04), 0.25, 1.4);
      const kills = Math.round(kpr * totalRounds);
      const deaths = Math.round(clamp(0.78 - (rating - 1) * 0.3 + normal(0, 0.045), 0.4, 0.98) * totalRounds);
      const hsPct = clamp(spec.hsBase + normal(0, 0.05) + (rating - 1) * 0.02, 0.12, 0.78);
      const ttk = Math.round(
        spec.ttkBase + MAP_TTK_OFFSET[map] + ctx.ttkMod[pid][map] - (rating - 1) * 70 - form * 60 + normal(0, 28),
      );
      const adr = Math.round(clamp(kpr * 102 + normal(5, 7), 35, 135) * 10) / 10;
      const tRounds = Math.round(totalRounds / 2);
      const attemptRate = spec.aggression * (spec.role === "Entry" ? 0.5 : spec.role === "AWP" ? 0.28 : 0.2);
      const attempts = Math.max(0, Math.round(tRounds * attemptRate + normal(0, 0.8)));
      const lean = ctx.aLean[pid][map];
      const entriesA = Math.round(attempts * lean);
      const entriesB = attempts - entriesA;
      const entryWins = Math.min(
        attempts,
        Math.max(0, Math.round(attempts * clamp(0.38 + spec.skill * 0.2 + form * 0.4 + normal(0, 0.08), 0.1, 0.85))),
      );
      // Time to first shot: entries/AWPs engage early, supports hold late.
      const ttfsBase =
        spec.role === "Entry" ? 11500 : spec.role === "AWP" ? 13500 : spec.role === "Rifler" ? 15500 : 18000;
      const ttfs = Math.round(ttfsBase - spec.aggression * 3000 + normal(0, 1200));
      // Utility volume by role; miss rate falls with skill and current form.
      const utilRate = spec.role === "Support" ? 0.62 : spec.role === "IGL" ? 0.55 : 0.4;
      const smokesThrown = Math.max(0, Math.round(totalRounds * utilRate * 0.55 + normal(0, 1.2)));
      const missRate = clamp(0.2 - spec.skill * 0.14 - form * 0.15 + normal(0, 0.04), 0.02, 0.4);
      const smokesMissed = Math.min(smokesThrown, Math.round(smokesThrown * missRate));
      const flashesThrown = Math.max(0, Math.round(totalRounds * utilRate * 0.7 + normal(0, 1.4)));
      const teammatesFlashed = Math.max(
        0,
        Math.round(flashesThrown * clamp(0.1 - spec.skill * 0.06 + normal(0, 0.03), 0.01, 0.25)),
      );
      lines.push({
        playerId: pid,
        kills,
        deaths,
        headshots: Math.round(kills * hsPct),
        adr,
        ttkMs: ttk,
        ttfsMs: ttfs,
        rating: Math.round(rating * 100) / 100,
        entriesA,
        entriesB,
        entryWins,
        smokesThrown,
        smokesMissed,
        flashesThrown,
        teammatesFlashed,
      });
    }
  }

  return {
    map,
    rounds: { [winner.team.id]: wr, [loser.team.id]: loserRounds },
    winnerId: winner.team.id,
    lines,
  };
}

const EVENTS: Array<{ name: string; from: number; to: number }> = [
  { name: "ESL Pro League Season 22", from: 0, to: 20 },
  { name: "BLAST Premier Fall Groups", from: 20, to: 38 },
  { name: "IEM Chengdu 2026", from: 38, to: 52 },
  { name: "Thunderpick World Championship", from: 52, to: 66 },
  { name: "BLAST Premier Fall Final", from: 66, to: 78 },
  { name: "PGL Singapore Major 2026 — RMR Closed Qualifier", from: 78, to: 999 },
];

function eventFor(dayOffset: number): string {
  return EVENTS.find((e) => dayOffset >= e.from && dayOffset < e.to)!.name;
}

function main() {
  const ctxs = buildContexts();
  const byId = new Map(ctxs.map((c) => [c.team.id, c]));
  const series: Series[] = [];
  let seriesN = 0;

  // Every ~4 days, pair all 16 teams into 8 series.
  for (let day = 0; day <= WINDOW_DAYS; day += 4) {
    const dateMs = START + day * DAY + Math.floor(rand() * 2) * DAY;
    const order = shuffle(ctxs);
    for (let i = 0; i < order.length; i += 2) {
      const a = order[i];
      const b = order[i + 1];
      if (rand() < 0.08) continue; // occasional bye
      const bestOf: 1 | 3 = rand() < 0.82 ? 3 : 1;
      const veto = runVeto(a, b, bestOf);
      const playedMaps = veto.filter((v) => v.kind === "pick" || v.kind === "decider").map((v) => v.map);
      const maps: MapResult[] = [];
      let winsA = 0;
      let winsB = 0;
      const need = bestOf === 3 ? 2 : 1;
      for (const m of playedMaps) {
        if (winsA === need || winsB === need) break;
        const res = playMap(a, b, m, dateMs);
        maps.push(res);
        if (res.winnerId === a.team.id) winsA++;
        else winsB++;
      }
      const date = new Date(dateMs).toISOString().slice(0, 10);
      series.push({
        id: `s${String(++seriesN).padStart(4, "0")}`,
        date,
        event: eventFor(day),
        bestOf,
        teamIds: [a.team.id, b.team.id],
        veto,
        maps,
        winnerId: winsA > winsB ? a.team.id : b.team.id,
      });
    }
  }

  series.sort((x, y) => x.date.localeCompare(y.date));

  const dataset: Dataset = {
    generatedAt: new Date().toISOString(),
    eventName: "PGL Singapore Major 2026",
    teams: ctxs.map((c) => c.team),
    players: ctxs.flatMap((c) => c.players),
    series,
  };

  const out = path.join(__dirname, "..", "data", "dataset.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(dataset));
  const sizeKb = Math.round(fs.statSync(out).size / 1024);
  console.log(`Wrote ${series.length} series, ${dataset.players.length} players -> ${out} (${sizeKb} KB)`);
  // Keep the byId map referenced for future extension without lint noise.
  void byId;
}

main();
