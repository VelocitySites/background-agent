"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { LiveBaselinePack, LiveRound } from "@/lib/live/types";
import { LiveMatchSimulator } from "@/lib/live/simulator";
import { liveWinProbability, livePlayerView, type LivePlayerView } from "@/lib/live/model";
import WinProbChart, { type ProbPoint } from "@/components/live/WinProbChart";
import Bar from "@/components/Bar";
import { MAP_LABELS } from "@/lib/types";

const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;

function DeltaBadge({
  value,
  format,
  goodWhenNegative = false,
  muted = false,
}: {
  value: number | null;
  format: (v: number) => string;
  goodWhenNegative?: boolean;
  muted?: boolean;
}) {
  if (value === null) return <span className="text-slate-600">—</span>;
  const good = goodWhenNegative ? value <= 0 : value >= 0;
  return (
    <span
      className={clsx(
        "font-mono",
        muted ? "text-slate-500" : good ? "text-up" : "text-down",
      )}
    >
      {value >= 0 ? "+" : ""}
      {format(value)}
    </span>
  );
}

function PlayerTile({ v }: { v: LivePlayerView }) {
  return (
    <div className="card p-3">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-bold text-white">{v.nickname}</span>
        <span className="text-[10px] text-slate-500">{v.role}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-mono text-lg font-semibold text-white">
          {v.kills}-{v.deaths}
        </span>
        <span className="font-mono text-[11px] text-slate-500">{Math.round(v.adr)} ADR</span>
        <span className="ml-auto font-mono text-sm">
          {v.liveRating.toFixed(2)}{" "}
          <DeltaBadge value={v.dRating} format={(x) => x.toFixed(2)} />
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1 text-[11px]">
        <div>
          <p className="text-slate-600">HS%</p>
          <p className="font-mono text-slate-300">
            {v.hsPct !== null ? pct(v.hsPct) : "—"}{" "}
            <DeltaBadge value={v.dHsPct} format={(x) => `${(x * 100).toFixed(0)}pp`} />
          </p>
        </div>
        <div>
          <p className="text-slate-600">TTK</p>
          <p className="font-mono text-slate-300">
            {v.ttkMs !== null ? `${Math.round(v.ttkMs)}ms` : "—"}{" "}
            <DeltaBadge value={v.dTtkMs} format={(x) => `${Math.round(x)}`} goodWhenNegative />
          </p>
        </div>
        <div>
          <p className="text-slate-600">TTFS</p>
          <p className="font-mono text-slate-300">
            {v.ttfsMs !== null ? `${(v.ttfsMs / 1000).toFixed(1)}s` : "—"}{" "}
            <DeltaBadge value={v.dTtfsMs} format={(x) => `${(x / 1000).toFixed(1)}`} goodWhenNegative />
          </p>
        </div>
        <div>
          <p className="text-slate-600">Smokes missed</p>
          <p
            className={clsx(
              "font-mono",
              v.smokesMissed > 0 ? "text-down" : "text-slate-300",
            )}
          >
            {v.smokesMissed}/{v.smokesThrown}
          </p>
        </div>
        <div>
          <p className="text-slate-600">Team flashed</p>
          <p className={clsx("font-mono", v.teammatesFlashed > 0 ? "text-down" : "text-slate-300")}>
            {v.teammatesFlashed}
          </p>
        </div>
        <div>
          <p className="text-slate-600">Openings</p>
          <p className="font-mono text-slate-300">
            <span className="text-up">{v.openingKills}</span>-
            <span className="text-down">{v.openingDeaths}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function FactorBar({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="flex items-center gap-2 text-xs" title={hint}>
      <span className="w-24 shrink-0 text-slate-400">{label}</span>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-ink-700/70">
        <div className="absolute left-1/2 top-0 h-full w-px bg-slate-500" />
        <div
          className={clsx("absolute top-0 h-full rounded-full", value >= 0 ? "bg-up" : "bg-down")}
          style={{
            left: value >= 0 ? "50%" : `${50 + value * 50}%`,
            width: `${Math.abs(value) * 50}%`,
          }}
        />
      </div>
      <span className="w-12 text-right font-mono text-slate-400">
        {value >= 0 ? "+" : ""}
        {(value * 100).toFixed(0)}
      </span>
    </div>
  );
}

function RoundStrip({
  rounds,
  teamAId,
  shortA,
  shortB,
}: {
  rounds: LiveRound[];
  teamAId: string;
  shortA: string;
  shortB: string;
}) {
  if (rounds.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1">
      <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
        rounds
      </span>
      {rounds.map((r, i) => {
        const aWon = r.winnerId === teamAId;
        const pistol = i === 0 || i === 12;
        return (
          <span key={r.roundNo} className="flex items-center">
            {(i === 12 || i === 24) && <span className="mx-1 h-4 w-px bg-slate-600" />}
            <span
              title={`R${r.roundNo} · ${aWon ? shortA : shortB} · ${r.endReason}`}
              className={clsx(
                "inline-block h-3.5 w-2.5 rounded-sm",
                aWon ? "bg-up" : "bg-down",
                pistol && "ring-1 ring-accent",
              )}
            />
          </span>
        );
      })}
      <span className="ml-2 text-[10px] text-slate-600">
        <span className="text-up">■</span> {shortA} · <span className="text-down">■</span> {shortB} ·
        amber ring = pistol
      </span>
    </div>
  );
}

function currentStreak(rounds: LiveRound[]): { teamId: string; n: number } | null {
  if (rounds.length === 0) return null;
  const last = rounds[rounds.length - 1].winnerId;
  let n = 0;
  for (let i = rounds.length - 1; i >= 0 && rounds[i].winnerId === last; i--) n++;
  return { teamId: last, n };
}

const WATCH_THRESHOLD = 0.15;
const WATCH_MIN_ROUNDS = 5;

function SynergyWatch({
  pack,
  viewsA,
  viewsB,
  rounds,
}: {
  pack: LiveBaselinePack;
  viewsA: LivePlayerView[];
  viewsB: LivePlayerView[];
  rounds: number;
}) {
  if (rounds < WATCH_MIN_ROUNDS) return null;
  const entries: Array<{ v: LivePlayerView; teamShort: string; hot: boolean }> = [];
  for (const [views, team] of [
    [viewsA, pack.teamA],
    [viewsB, pack.teamB],
  ] as const) {
    for (const v of views) {
      if (v.dRating >= WATCH_THRESHOLD) entries.push({ v, teamShort: team.shortName, hot: true });
      else if (v.dRating <= -WATCH_THRESHOLD) entries.push({ v, teamShort: team.shortName, hot: false });
    }
  }
  if (entries.length === 0) return null;
  entries.sort((x, y) => Math.abs(y.v.dRating) - Math.abs(x.v.dRating));
  const baseOf = (id: string) =>
    [...pack.teamA.players, ...pack.teamB.players].find((p) => p.playerId === id)!;
  return (
    <div className="card p-4">
      <p className="stat-label mb-2">Synergy watch — what over/under-performance has meant historically</p>
      <ul className="space-y-2">
        {entries.slice(0, 4).map(({ v, teamShort, hot }) => {
          const imp = baseOf(v.playerId).impact;
          const wr = hot ? imp.winRateHot : imp.winRateCold;
          const n = hot ? imp.hotMaps : imp.coldMaps;
          return (
            <li key={v.playerId} className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className={clsx("font-bold", hot ? "text-up" : "text-down")}>
                {hot ? "▲" : "▼"} {v.nickname}
              </span>
              <span className="font-mono text-xs text-slate-400">
                {v.dRating >= 0 ? "+" : ""}
                {v.dRating.toFixed(2)} vs normal
              </span>
              <span className="text-xs text-slate-400">
                — {teamShort} historically win {pct(wr)} of his {hot ? "hot" : "cold"} maps
                <span className="text-slate-600"> ({n} maps, {pct(imp.winRateOverall)} overall)</span>
                {hot && imp.topTeammate && (
                  <>
                    ; {imp.topTeammate.nickname} usually lifts +{imp.topTeammate.lift.toFixed(2)}
                  </>
                )}
                {hot && imp.oppDeltaWhenHot < -0.02 && (
                  <>
                    ; opponents drop {imp.oppDeltaWhenHot.toFixed(2)}
                  </>
                )}
                {!imp.reliable && <span className="text-slate-600"> · thin sample</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function LiveTracker({ pack, seed }: { pack: LiveBaselinePack; seed: number }) {
  const simRef = useRef<LiveMatchSimulator | null>(null);
  const [tick, setTick] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [currentSeed, setCurrentSeed] = useState(seed);
  const [history, setHistory] = useState<ProbPoint[]>([{ round: 0, p: pack.pPriorA }]);

  if (simRef.current === null) {
    simRef.current = new LiveMatchSimulator(pack, currentSeed);
  }
  const sim = simRef.current;

  const step = () => {
    const r = sim.playRound();
    if (r === null) {
      setRunning(false);
      return;
    }
    const { pMapA } = liveWinProbability(sim.state, pack);
    const finished = sim.isFinished();
    setHistory((h) => [
      ...h,
      { round: r.roundNo, p: finished ? (sim.score.a > sim.score.b ? 1 : 0) : pMapA },
    ]);
    if (finished) setRunning(false);
    setTick((t) => t + 1);
  };

  const reset = (newSeed?: number) => {
    const s = newSeed ?? Math.floor(Math.random() * 1e9);
    setCurrentSeed(s);
    simRef.current = new LiveMatchSimulator(pack, s);
    setHistory([{ round: 0, p: pack.pPriorA }]);
    setRunning(false);
    setTick((t) => t + 1);
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(step, 1400 / speed);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, speed, tick === -1]);

  const live = useMemo(() => liveWinProbability(sim.state, pack), [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const viewsA = pack.teamA.players.map((b) => livePlayerView(sim.state, b));
  const viewsB = pack.teamB.players.map((b) => livePlayerView(sim.state, b));
  const finished = sim.isFinished();
  const lastRound: LiveRound | undefined = sim.state.rounds[sim.state.rounds.length - 1];
  const roundIdx = sim.state.rounds.length;
  const aIsCT = roundIdx < 12 ? sim.state.aStartsCT : !sim.state.aStartsCT;
  const nickOf = (id: string) =>
    [...pack.teamA.players, ...pack.teamB.players].find((p) => p.playerId === id)?.nickname ?? id;

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <button
          onClick={() => (finished ? reset() : setRunning((r) => !r))}
          className="rounded-md bg-accent px-5 py-2 text-sm font-bold text-ink-950 hover:bg-accent-dim"
        >
          {finished ? "New match (reseed)" : running ? "Pause" : sim.state.rounds.length === 0 ? "Go live" : "Resume"}
        </button>
        <button
          onClick={step}
          disabled={running || finished}
          className="rounded-md bg-ink-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-ink-700 disabled:opacity-40"
        >
          Step round
        </button>
        <button
          onClick={() => reset(currentSeed)}
          className="rounded-md bg-ink-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-ink-700"
        >
          Replay same match
        </button>
        <label className="ml-auto flex items-center gap-2 text-xs text-slate-400">
          Speed
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="rounded-md border border-ink-700 bg-ink-850 px-2 py-1 text-sm text-white"
          >
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={4}>4×</option>
            <option value={8}>8×</option>
          </select>
        </label>
        <span className="font-mono text-[11px] text-slate-600">seed {currentSeed}</span>
      </div>

      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-right">
            <p className="text-lg font-bold text-white">{pack.teamA.shortName}</p>
            <p className="text-[11px] font-semibold text-slate-500">{aIsCT ? "CT" : "T"} side</p>
          </div>
          <div className="text-center">
            <p className="font-mono text-4xl font-bold text-white">
              {live.score.a}
              <span className="mx-2 text-slate-600">:</span>
              {live.score.b}
            </p>
            <p className="stat-label mt-1">
              {MAP_LABELS[pack.map]} · round {sim.state.rounds.length}
              {finished && <span className="ml-1 font-bold text-accent">· FINAL</span>}
            </p>
            {(() => {
              const streak = currentStreak(sim.state.rounds);
              if (!streak || streak.n < 3 || finished) return null;
              const short =
                streak.teamId === pack.teamA.teamId ? pack.teamA.shortName : pack.teamB.shortName;
              return (
                <p className="mt-1 text-[11px] font-semibold text-accent">
                  {short} on a {streak.n}-round streak
                </p>
              );
            })()}
          </div>
          <div>
            <p className="text-lg font-bold text-white">{pack.teamB.shortName}</p>
            <p className="text-[11px] font-semibold text-slate-500">{aIsCT ? "T" : "CT"} side</p>
          </div>
        </div>
        <RoundStrip
          rounds={sim.state.rounds}
          teamAId={pack.teamA.teamId}
          shortA={pack.teamA.shortName}
          shortB={pack.teamB.shortName}
        />
        {lastRound && (
          <div className="mt-3 grid grid-cols-2 gap-4 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span>equip</span>
              <Bar value={lastRound.equipment[pack.teamA.teamId] ?? 0} color="bg-slate-400" className="w-24" />
            </div>
            <div className="flex items-center justify-end gap-2">
              <Bar value={lastRound.equipment[pack.teamB.teamId] ?? 0} color="bg-slate-400" className="w-24" />
              <span>equip</span>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-4 lg:col-span-2">
          <div className="mb-1 flex items-baseline justify-between">
            <p className="stat-label">Live win probability</p>
            <p className="font-mono text-xl font-bold text-accent">
              {pack.teamA.shortName} {pct(history[history.length - 1].p, 1)}
            </p>
          </div>
          <WinProbChart history={history} labelA={pack.teamA.shortName} labelB={pack.teamB.shortName} />
        </div>
        <div className="card space-y-2.5 p-4">
          <p className="stat-label mb-1">Model factors (+{pack.teamA.shortName} / −{pack.teamB.shortName})</p>
          <FactorBar
            label="Performance"
            value={live.factors.performance}
            hint="Avg live rating vs each player's pre-match baseline"
          />
          <FactorBar label="Opening duels" value={live.factors.openingDuels} hint="First-kill differential" />
          <FactorBar label="Economy" value={live.factors.economy} hint="Equipment edge, last 3 rounds" />
          <FactorBar
            label="Utility"
            value={live.factors.utility}
            hint="Missed smokes and teammates flashed, inverted"
          />
          <p className="pt-1 text-[11px] text-slate-600">
            evidence ramp-in {pct(live.factors.rampIn)} · prior {pct(pack.pPriorA, 1)} ·
            per-round {pct(live.pRoundA, 1)}
          </p>
        </div>
      </div>

      <SynergyWatch pack={pack} viewsA={viewsA} viewsB={viewsB} rounds={sim.state.rounds.length} />

      <div className="grid gap-4 lg:grid-cols-2">
        {[
          { team: pack.teamA, views: viewsA },
          { team: pack.teamB, views: viewsB },
        ].map(({ team, views }) => (
          <div key={team.teamId}>
            <p className="stat-label mb-2">{team.name} — live vs normal</p>
            <div className="space-y-2">
              {views.map((v) => (
                <PlayerTile key={v.playerId} v={v} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {sim.state.rounds.length > 0 && (
        <div className="card p-4">
          <p className="stat-label mb-2">Round log</p>
          <ul className="space-y-1 font-mono text-xs text-slate-400">
            {[...sim.state.rounds]
              .reverse()
              .slice(0, 10)
              .map((r) => {
                const opener = r.players.find((p) => p.openingKill);
                const winnerShort =
                  r.winnerId === pack.teamA.teamId ? pack.teamA.shortName : pack.teamB.shortName;
                return (
                  <li key={r.roundNo}>
                    <span className="text-slate-600">R{String(r.roundNo).padStart(2, "0")}</span>{" "}
                    <span className="font-semibold text-white">{winnerShort}</span> win ({r.endReason})
                    {opener && (
                      <span className="text-slate-500"> · opening kill {nickOf(opener.playerId)}</span>
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </div>
  );
}
