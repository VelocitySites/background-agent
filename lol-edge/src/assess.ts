import type { BaselineIndex } from "./baseline.ts";
import { evaluatePlayerEdge } from "./player.ts";
import { evaluateState } from "./state.ts";
import type { Assessment, EvaluateOptions, LiveView, PlayerEdge, StateEdge, StateReading } from "./types.ts";

/** Score the pre-game player price and every live lead present on this snapshot. */
export function assessLive(
  index: BaselineIndex,
  view: LiveView,
  options?: EvaluateOptions,
): Assessment {
  const player = evaluatePlayerEdge(index, view, options);
  const state: StateEdge[] = [];
  if (view.gameTimeSec != null && view.cs != null) {
    state.push(evaluateState(index, reading(view, "cs", view.cs), options));
  }
  if (view.gameTimeSec != null && view.goldDiff != null) {
    state.push(evaluateState(index, reading(view, "gold-diff", view.goldDiff), options));
  }
  if (view.gameTimeSec != null && view.killDiff != null) {
    state.push(evaluateState(index, reading(view, "kill-diff", view.killDiff), options));
  }
  const best = [...state, player]
    .filter((edge) => edge.actionable && edge.edge != null)
    .sort((a, b) => (b.edge ?? 0) - (a.edge ?? 0))[0] ?? null;
  return { player, state, best };
}

function reading(view: LiveView, feature: StateReading["feature"], value: number): StateReading {
  return {
    playerId: view.playerId,
    championId: view.championId,
    supportChampionId: view.supportChampionId,
    opponentChampionId: view.opponentChampionId,
    gameTimeSec: view.gameTimeSec ?? 0,
    feature,
    value,
    odds: view.odds,
  };
}

export function edgeKind(edge: PlayerEdge | StateEdge): string {
  return edge.kind === "player" ? `player:${edge.scope}` : edge.kind;
}
