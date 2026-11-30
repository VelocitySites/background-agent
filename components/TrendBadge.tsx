import clsx from "clsx";
import type { Direction } from "@/lib/analytics/trends";

export default function TrendBadge({
  direction,
  slopePer30d,
  className,
}: {
  direction: Direction;
  slopePer30d?: number;
  className?: string;
}) {
  const glyph = direction === "up" ? "▲" : direction === "down" ? "▼" : "◆";
  const label =
    slopePer30d !== undefined
      ? `${slopePer30d >= 0 ? "+" : ""}${slopePer30d.toFixed(2)}/30d`
      : direction;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        direction === "up" && "bg-up/10 text-up",
        direction === "down" && "bg-down/10 text-down",
        direction === "flat" && "bg-flat/10 text-flat",
        className,
      )}
    >
      <span className="text-[9px]">{glyph}</span>
      {label}
    </span>
  );
}
