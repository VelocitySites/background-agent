import { cn } from "@/lib/utils";
import type { FitVerdict } from "@/lib/shop/fit";

const DARK: Record<FitVerdict, string> = {
  true: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
  "too-small": "bg-accent-500/20 text-accent-200 border-accent-400/50",
  "too-large": "bg-amber-500/20 text-amber-100 border-amber-400/40",
  "one-size": "bg-brand-700/80 text-brand-200 border-brand-500/50",
  unknown: "bg-brand-800 text-brand-400 border-brand-600",
};

const LIGHT: Record<FitVerdict, string> = {
  true: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "too-small": "bg-accent-50 text-accent-800 border-accent-200",
  "too-large": "bg-amber-50 text-amber-800 border-amber-200",
  "one-size": "bg-brand-100 text-brand-700 border-brand-200",
  unknown: "bg-brand-50 text-brand-600 border-brand-200",
};

export function FitBadge({
  verdict,
  label,
  className,
  surface = "dark",
}: {
  verdict: FitVerdict;
  label: string;
  className?: string;
  surface?: "dark" | "light";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]",
        surface === "light" ? LIGHT[verdict] : DARK[verdict],
        className
      )}
    >
      {label}
    </span>
  );
}
