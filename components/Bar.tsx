import clsx from "clsx";

/** Simple horizontal proportion bar (0..1). */
export default function Bar({
  value,
  color = "bg-accent",
  className,
}: {
  value: number;
  color?: string;
  className?: string;
}) {
  return (
    <div className={clsx("h-1.5 w-full overflow-hidden rounded-full bg-ink-700/70", className)}>
      <div
        className={clsx("h-full rounded-full", color)}
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
      />
    </div>
  );
}
