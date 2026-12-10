import type { MarketOdds } from "./types.ts";

/** Bookmaker-implied probability. Vig is still inside a single side's price. */
export function impliedProbability(odds: MarketOdds): number {
  const hasDecimal = odds.decimal != null;
  const hasAmerican = odds.american != null;
  if (hasDecimal === hasAmerican) {
    throw new Error("Provide exactly one of decimal or american odds");
  }
  if (hasDecimal) {
    const decimal = odds.decimal as number;
    if (!Number.isFinite(decimal) || decimal <= 1) {
      throw new Error("Decimal odds must be a finite number greater than 1");
    }
    return 1 / decimal;
  }
  const american = odds.american as number;
  if (!Number.isFinite(american) || american === 0) {
    throw new Error("American odds must be a finite number other than 0");
  }
  if (american > 0) return 100 / (american + 100);
  return -american / (-american + 100);
}

/** American price for a decimal quote. 2.00 is +100, 1.67 is about -149. */
export function americanFromDecimal(decimal: number): number {
  if (!Number.isFinite(decimal) || decimal <= 1) {
    throw new Error("Decimal odds must be a finite number greater than 1");
  }
  if (decimal >= 2) return Math.round((decimal - 1) * 100);
  return Math.round(-100 / (decimal - 1));
}

export function wilsonInterval(
  wins: number,
  n: number,
  z = 1.96,
): { rate: number; low: number; high: number } {
  if (n <= 0) return { rate: 0, low: 0, high: 1 };
  const p = wins / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const margin =
    (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    rate: p,
    low: clamp01(center - margin),
    high: clamp01(center + margin),
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
