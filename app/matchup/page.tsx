import clsx from "clsx";
import { dataset, getTeam } from "@/lib/data";
import { MAP_LABELS } from "@/lib/types";
import { predictSeries, type ExpectedLine } from "@/lib/analytics/predict";
import { headToHead } from "@/lib/analytics/h2h";
import VetoFlow from "@/components/VetoFlow";
import Bar from "@/components/Bar";
import { pct, num } from "@/lib/format";

export const dynamic = "force-dynamic";

function LinesTable({ title, lines }: { title: string; lines: ExpectedLine[] }) {
  const sorted = [...lines].sort((a, b) => b.expRating - a.expRating);
  return (
    <div className="min-w-0">
      <p className="stat-label mb-1">{title}</p>
      <div className="overflow-x-auto">
        <table className="table-base text-xs">
        <thead>
          <tr>
            <th>Player</th>
            <th className="text-right">Proj rating</th>
            <th className="text-right">Proj kills</th>
            <th className="text-right">HS%</th>
            <th className="text-right">TTK</th>
            <th className="text-right">Form</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((l) => (
            <tr key={l.playerId}>
              <td>
                <span className="font-semibold text-white">{l.nickname}</span>
                <span className="ml-2 text-[11px] text-slate-500">{l.role}</span>
              </td>
              <td className="text-right font-mono">{num(l.expRating)}</td>
              <td className="text-right font-mono">{Math.round(l.expKills)}</td>
              <td className="text-right font-mono">{pct(l.expHsPct, 1)}</td>
              <td className="text-right font-mono">{Math.round(l.expTtkMs)}ms</td>
              <td
                className={clsx(
                  "text-right font-mono",
                  l.formAdj > 0.02 ? "text-up" : l.formAdj < -0.02 ? "text-down" : "text-slate-500",
                )}
              >
                {l.formAdj >= 0 ? "+" : ""}
                {l.formAdj.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MatchupPage({
  searchParams,
}: {
  searchParams: { a?: string; b?: string };
}) {
  const teams = [...dataset.teams].sort((x, y) => x.seed - y.seed);
  const aId = teams.some((t) => t.id === searchParams.a) ? searchParams.a! : "vitality";
  const bId =
    teams.some((t) => t.id === searchParams.b) && searchParams.b !== aId
      ? searchParams.b!
      : aId === "spirit"
        ? "vitality"
        : "spirit";
  const a = getTeam(aId);
  const b = getTeam(bId);
  const pred = predictSeries(aId, bId);
  const h2h = headToHead(aId, bId);

  return (
    <div className="space-y-8">
      <section>
        <p className="stat-label">BO3 series prediction</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
          Matchup predictor
        </h1>
      </section>

      <form method="get" className="card flex flex-wrap items-end gap-4 p-4">
        {(
          [
            ["a", "Team A", aId],
            ["b", "Team B", bId],
          ] as const
        ).map(([name, label, value]) => (
          <label key={name} className="flex flex-col gap-1">
            <span className="stat-label">{label}</span>
            <select
              name={name}
              defaultValue={value}
              className="rounded-md border border-ink-700 bg-ink-850 px-3 py-2 text-sm text-white outline-none focus:border-accent"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.seed} {t.name}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button
          type="submit"
          className="rounded-md bg-accent px-5 py-2 text-sm font-bold text-ink-950 hover:bg-accent-dim"
        >
          Predict series
        </button>
      </form>

      <section className="card p-5">
        <div className="flex flex-wrap items-center gap-6">
          <div className="min-w-56 flex-1">
            <div className="flex items-baseline justify-between text-lg font-bold">
              <span className={pred.pSeriesA >= 0.5 ? "text-accent" : "text-white"}>{a.name}</span>
              <span className="font-mono text-2xl text-white">{pct(pred.pSeriesA, 1)}</span>
            </div>
            <Bar value={pred.pSeriesA} className="my-2 h-2.5" color="bg-accent" />
            <div className="flex items-baseline justify-between text-lg font-bold">
              <span className={pred.pSeriesA < 0.5 ? "text-accent" : "text-white"}>{b.name}</span>
              <span className="font-mono text-2xl text-white">{pct(1 - pred.pSeriesA, 1)}</span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3 text-center">
            {(
              [
                ["2-0", pred.p20],
                ["2-1", pred.p21],
                ["1-2", pred.p12],
                ["0-2", pred.p02],
              ] as const
            ).map(([score, p]) => (
              <div key={score} className="rounded-lg bg-ink-850 px-4 py-3">
                <p className="font-mono text-lg font-semibold text-white">{pct(p)}</p>
                <p className="stat-label mt-0.5">
                  {a.shortName} {score}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="space-y-6 lg:col-span-2">
          <div>
            <h2 className="mb-3 text-lg font-bold text-white">Predicted veto</h2>
            <VetoFlow steps={pred.veto} />
          </div>
          <div>
            <h2 className="mb-3 text-lg font-bold text-white">Head-to-head</h2>
            {h2h.meetings.length === 0 ? (
              <p className="card px-4 py-3 text-sm text-slate-500">
                No meetings in the tracked window — the prediction rests on each team&apos;s
                separate history.
              </p>
            ) : (
              <div className="card p-4">
                <p className="mb-3 text-sm">
                  <span className="font-bold text-white">{a.shortName}</span>{" "}
                  <span className="font-mono text-lg text-accent">
                    {h2h.seriesWinsA}–{h2h.seriesWinsB}
                  </span>{" "}
                  <span className="font-bold text-white">{b.shortName}</span>{" "}
                  <span className="text-xs text-slate-500">
                    in {h2h.meetings.length} series (feeds the map model, shrunk by sample size)
                  </span>
                </p>
                <ul className="space-y-2 text-xs">
                  {h2h.meetings.slice(0, 6).map((m) => (
                    <li key={m.seriesId} className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-slate-600">{m.date}</span>
                      <span
                        className={clsx(
                          "font-bold",
                          m.winnerId === aId ? "text-up" : "text-down",
                        )}
                      >
                        {getTeam(m.winnerId).shortName} win
                      </span>
                      <span className="text-slate-500">
                        {m.maps
                          .map(
                            (mm) =>
                              `${MAP_LABELS[mm.map]} ${mm.scoreA}-${mm.scoreB}`,
                          )
                          .join(" · ")}
                      </span>
                      <span className="ml-auto truncate text-slate-600">{m.event}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-4 lg:col-span-3">
          <h2 className="text-lg font-bold text-white">Predicted maps</h2>
          {pred.maps.map((m, i) => (
            <div key={m.map} className="card p-4">
              <div className="mb-2 flex items-center gap-3">
                <span className="font-mono text-xs text-slate-600">MAP {i + 1}</span>
                <span className="font-bold text-white">{MAP_LABELS[m.map]}</span>
                <span className="text-xs text-slate-500">
                  {m.pickedBy ? `${getTeam(m.pickedBy).shortName} pick` : "decider"}
                </span>
                {(() => {
                  const rec = h2h.perMap[m.map];
                  return rec && rec.played > 0 ? (
                    <span className="text-xs text-slate-500">
                      · H2H {rec.winsA}-{rec.played - rec.winsA} {a.shortName}
                    </span>
                  ) : null;
                })()}
                <span className="ml-auto font-mono text-sm">
                  <span className={m.pWinA >= 0.5 ? "text-up" : "text-slate-400"}>
                    {a.shortName} {pct(m.pWinA)}
                  </span>
                  <span className="mx-1 text-slate-600">/</span>
                  <span className={m.pWinA < 0.5 ? "text-up" : "text-slate-400"}>
                    {b.shortName} {pct(1 - m.pWinA)}
                  </span>
                </span>
              </div>
              <Bar value={m.pWinA} className="mb-4 h-2" color={m.pWinA >= 0.5 ? "bg-up" : "bg-down"} />
              <div className="grid min-w-0 gap-5">
                <LinesTable title={`${a.shortName} projected lines`} lines={m.linesA} />
                <LinesTable title={`${b.shortName} projected lines`} lines={m.linesB} />
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
