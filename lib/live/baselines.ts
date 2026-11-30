import { dataset, getTeam, teamPlayers } from "@/lib/data";
import type { MapName } from "@/lib/types";
import { playerProfile } from "@/lib/analytics/players";
import { formAdjustment, playerRatingTrend } from "@/lib/analytics/trends";
import { teamVetoProfile } from "@/lib/analytics/veto";
import { buildTeamCtx, mapWinProbability } from "@/lib/analytics/predict";
import { playerImpact } from "@/lib/analytics/synergy";
import type { LiveBaselinePack, PlayerBaseline, TeamLiveBaseline } from "./types";

const EXPECTED_ROUNDS = 22;

/** League-wide CT round share per map (league constants; refine with side data). */
const CT_BIAS: Record<MapName, number> = {
  ancient: 0.53,
  anubis: 0.49,
  dust2: 0.51,
  inferno: 0.53,
  mirage: 0.52,
  nuke: 0.56,
  train: 0.55,
};

function teamBaseline(teamId: string, map: MapName): TeamLiveBaseline {
  const team = getTeam(teamId);
  const veto = teamVetoProfile(teamId);
  const players = teamPlayers(teamId);

  const raw = players.map((p) => {
    const prof = playerProfile(p.id);
    const pm = prof.perMap.find((m) => m.map === map);
    const played = pm?.mapsPlayed ?? 0;
    const w = played / (played + 4);
    const blend = <K extends "rating" | "adr" | "hsPct" | "ttkMs" | "ttfsMs" | "smokeMissRate">(key: K) =>
      (pm ? pm[key] * w : 0) + prof.overall[key] * (pm ? 1 - w : 1);
    const fAdj = formAdjustment(playerRatingTrend(p.id));
    const entryAttempts = pm?.entryAttempts ?? prof.overall.entryAttempts;
    const imp = playerImpact(p.id);
    const topTeammate =
      [...imp.teammates].sort((x, y) => y.liftWhenHot - x.liftWhenHot)[0] ?? null;
    return {
      playerId: p.id,
      nickname: p.nickname,
      role: p.role,
      teamId,
      rating: blend("rating") + fAdj,
      killsPerRound:
        prof.overall.mapsPlayed > 0
          ? prof.overall.kills / (prof.overall.mapsPlayed * EXPECTED_ROUNDS)
          : 0.65,
      adr: blend("adr"),
      hsPct: blend("hsPct"),
      ttkMs: blend("ttkMs"),
      ttfsMs: blend("ttfsMs"),
      smokeMissRate: blend("smokeMissRate"),
      teamFlashRate:
        prof.overall.flashesThrown > 0
          ? prof.overall.teammatesFlashed / prof.overall.flashesThrown
          : 0.08,
      smokesPerRound:
        prof.overall.mapsPlayed > 0
          ? prof.overall.smokesThrown / (prof.overall.mapsPlayed * EXPECTED_ROUNDS)
          : 0.25,
      flashesPerRound:
        prof.overall.mapsPlayed > 0
          ? prof.overall.flashesThrown / (prof.overall.mapsPlayed * EXPECTED_ROUNDS)
          : 0.3,
      impact: {
        winRateHot: imp.winRateHot,
        winRateCold: imp.winRateCold,
        winRateOverall: imp.winRateOverall,
        hotMaps: imp.hotMaps,
        coldMaps: imp.coldMaps,
        reliable: imp.reliable,
        topTeammate:
          topTeammate && topTeammate.liftWhenHot > 0.02
            ? { nickname: topTeammate.nickname, lift: topTeammate.liftWhenHot }
            : null,
        oppDeltaWhenHot: imp.oppDeltaWhenHot,
      },
      entryAttempts,
    };
  });
  const totalAttempts = raw.reduce((s, r) => s + r.entryAttempts, 0);
  const baselines: PlayerBaseline[] = raw.map(({ entryAttempts, ...rest }) => ({
    ...rest,
    openingShare: totalAttempts > 0 ? entryAttempts / totalAttempts : 0.2,
  }));

  return {
    teamId,
    name: team.name,
    shortName: team.shortName,
    mapStrength: veto.maps[map].strength,
    players: baselines,
  };
}

export function buildBaselinePack(teamAId: string, teamBId: string, map: MapName): LiveBaselinePack {
  const a = buildTeamCtx(teamAId);
  const b = buildTeamCtx(teamBId);
  return {
    map,
    teamA: teamBaseline(teamAId, map),
    teamB: teamBaseline(teamBId, map),
    pPriorA: mapWinProbability(a, b, map),
    ctBias: CT_BIAS[map],
  };
}

export function allTeamsForPicker() {
  return [...dataset.teams].sort((x, y) => x.seed - y.seed).map((t) => ({ id: t.id, name: t.name, seed: t.seed }));
}
