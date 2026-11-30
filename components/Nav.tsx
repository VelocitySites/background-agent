import Link from "next/link";

const links = [
  { href: "/", label: "Overview" },
  { href: "/players", label: "Players" },
  { href: "/matchup", label: "Matchup Predictor" },
  { href: "/live", label: "Live Tracker" },
  { href: "/maps", label: "Map Meta" },
];

export default function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-ink-700/60 bg-ink-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-extrabold tracking-tight text-white">
            MAJOR<span className="text-accent">SCOPE</span>
          </span>
          <span className="hidden text-xs text-slate-500 sm:block">PGL Singapore Major 2026</span>
        </Link>
        <nav className="ml-auto flex gap-1 text-sm">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-md px-3 py-1.5 font-medium text-slate-300 hover:bg-ink-800 hover:text-white"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
