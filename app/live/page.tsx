import { dataset } from "@/lib/data";
import { MAPS, MAP_LABELS, type MapName } from "@/lib/types";
import { predictVeto } from "@/lib/analytics/veto";
import { buildBaselinePack } from "@/lib/live/baselines";
import LiveTracker from "@/components/live/LiveTracker";

export const dynamic = "force-dynamic";

export default function LivePage({
  searchParams,
}: {
  searchParams: { a?: string; b?: string; map?: string; seed?: string };
}) {
  const teams = [...dataset.teams].sort((x, y) => x.seed - y.seed);
  const aId = teams.some((t) => t.id === searchParams.a) ? searchParams.a! : "vitality";
  const bId =
    teams.some((t) => t.id === searchParams.b) && searchParams.b !== aId
      ? searchParams.b!
      : aId === "spirit"
        ? "vitality"
        : "spirit";

  let map: MapName;
  if (MAPS.includes(searchParams.map as MapName)) {
    map = searchParams.map as MapName;
  } else {
    const veto = predictVeto(aId, bId);
    map = veto.find((v) => v.kind === "pick")!.map;
  }
  const seed = Number.isFinite(Number(searchParams.seed))
    ? Number(searchParams.seed)
    : Math.floor(Math.random() * 1e9);

  const pack = buildBaselinePack(aId, bId, map);

  return (
    <div className="space-y-6">
      <section>
        <p className="stat-label">Round-by-round tracking &amp; in-map prediction</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">Live tracker</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Simulated live feed (seeded, replayable) driving the real analytics: time to first shot,
          time to kill, HS%, missed utility and performance-vs-normal per player, all folded into a
          round-by-round map win probability. A CS2 GSI or demo-parsing adapter can replace the
          simulator — see <code className="font-mono">docs/live-ingestion.md</code>.
        </p>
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
        <label className="flex flex-col gap-1">
          <span className="stat-label">Map</span>
          <select
            name="map"
            defaultValue={searchParams.map && MAPS.includes(searchParams.map as MapName) ? searchParams.map : ""}
            className="rounded-md border border-ink-700 bg-ink-850 px-3 py-2 text-sm text-white outline-none focus:border-accent"
          >
            <option value="">Auto (predicted first pick)</option>
            {MAPS.map((m) => (
              <option key={m} value={m}>
                {MAP_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-md bg-accent px-5 py-2 text-sm font-bold text-ink-950 hover:bg-accent-dim"
        >
          Load matchup
        </button>
      </form>

      <LiveTracker key={`${aId}-${bId}-${map}-${seed}`} pack={pack} seed={seed} />
    </div>
  );
}
