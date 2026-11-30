import clsx from "clsx";
import { getTeam } from "@/lib/data";
import { MAP_LABELS } from "@/lib/types";
import type { PredictedVetoStep } from "@/lib/analytics/veto";
import { pct } from "@/lib/format";

export default function VetoFlow({ steps }: { steps: PredictedVetoStep[] }) {
  return (
    <ol className="space-y-1.5">
      {steps.map((s, i) => (
        <li
          key={i}
          className={clsx(
            "flex items-center gap-3 rounded-lg border px-3 py-2 text-sm",
            s.kind === "ban" && "border-ink-700/50 bg-ink-900/60",
            s.kind === "pick" && "border-up/30 bg-up/5",
            s.kind === "decider" && "border-accent/40 bg-accent/5",
          )}
        >
          <span className="w-5 text-right font-mono text-xs text-slate-600">{i + 1}</span>
          <span className="w-12 font-mono text-xs font-semibold text-slate-400">
            {s.teamId ? getTeam(s.teamId).shortName : "—"}
          </span>
          <span
            className={clsx(
              "w-14 text-[11px] font-bold uppercase tracking-wide",
              s.kind === "ban" ? "text-down" : s.kind === "pick" ? "text-up" : "text-accent",
            )}
          >
            {s.kind}
          </span>
          <span className="w-20 font-semibold text-white">{MAP_LABELS[s.map]}</span>
          <span className="hidden flex-1 truncate text-xs text-slate-500 md:block" title={s.rationale}>
            {s.rationale}
          </span>
          <span className="ml-auto font-mono text-xs text-slate-400">{pct(s.confidence)}</span>
        </li>
      ))}
    </ol>
  );
}
