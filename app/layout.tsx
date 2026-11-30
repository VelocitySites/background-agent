import type { Metadata } from "next";
import Nav from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "MajorScope — PGL Singapore Major 2026 Analytics",
  description:
    "CS2 pro-stat analytics for the PGL Singapore Major 2026: map-specific player performance, form trends, veto modelling and series predictions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">
        <Nav />
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-xs text-slate-600">
          Sample dataset (seeded simulation of Sep–Nov 2026 tier-1 results). Swap{" "}
          <code className="font-mono">data/dataset.json</code> for a live ingestion feed to go
          production — all analytics derive from match-level records.
        </footer>
      </body>
    </html>
  );
}
