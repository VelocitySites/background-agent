import type { ClothingSlot } from "../../types";
import type { ClothingItem } from "./catalog";
import {
  hasMeasurements,
  parseHeightInches,
  parseInches,
  parseShoeSize,
  type ShopperMeasurements,
} from "./measurements";

export type FitVerdict = "too-small" | "true" | "too-large" | "one-size" | "unknown";

export interface ItemFit {
  itemId: string;
  slot: ClothingSlot;
  selectedSize: string | null;
  recommendedSize: string | null;
  verdict: FitVerdict;
  label: string;
  detail: string;
}

const LETTER_TO_CHEST: Record<string, number> = {
  xxs: 32,
  xs: 33,
  s: 36,
  m: 40,
  l: 43,
  xl: 46,
  xxl: 50,
  xxxl: 54,
};

const LETTER_TO_WAIST: Record<string, number> = {
  xs: 27,
  s: 29,
  m: 32,
  l: 35,
  xl: 38,
  xxl: 42,
};

const COMBO_TO_HEIGHT: Record<string, number> = {
  "s/m": 64,
  "m/l": 70,
  "l/xl": 75,
};

const VERDICT_LABEL: Record<FitVerdict, string> = {
  "too-small": "Too small",
  true: "True to size",
  "too-large": "Too large",
  "one-size": "One size",
  unknown: "Need measurements",
};

export function isOneSize(size: string | null | undefined): boolean {
  if (!size) return false;
  const n = normalizeSize(size);
  return n === "onesize" || n === "os" || n === "uni" || n === "onesizefitsall";
}

export function pickDefaultSize(
  item: ClothingItem,
  measurements: ShopperMeasurements | null
): string {
  const sizes = item.sizes?.length ? item.sizes : ["One size"];
  const recommended = recommendSizeForItem(item, measurements);
  if (recommended && sizes.includes(recommended)) return recommended;
  if (sizes.length === 1) return sizes[0];
  return sizes[Math.floor(sizes.length / 2)] ?? "One size";
}

export function recommendSizeForItem(
  item: ClothingItem,
  measurements: ShopperMeasurements | null
): string | null {
  const sizes = item.sizes?.length ? item.sizes : ["One size"];
  if (sizes.length === 1) return sizes[0];
  if (sizes.every(isOneSize)) return sizes[0];
  if (!hasMeasurements(measurements)) {
    if (sizes.includes("M")) return "M";
    if (item.slot === "feet" && sizes.includes("10")) return "10";
    return sizes[Math.floor((sizes.length - 1) / 2)] ?? sizes[0];
  }

  const target = targetValue(item, measurements!);
  if (target == null) return sizes[Math.floor(sizes.length / 2)] ?? sizes[0];

  let best = sizes[0];
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const size of sizes) {
    const mapped = mapSizeToTarget(item, size);
    if (mapped == null) continue;
    const delta = Math.abs(mapped - target);
    if (delta < bestDelta) {
      best = size;
      bestDelta = delta;
    }
  }
  return best;
}

export function fitForItem(
  item: ClothingItem,
  selectedSize: string | null | undefined,
  measurements: ShopperMeasurements | null
): ItemFit {
  const sizes = item.sizes?.length ? item.sizes : ["One size"];
  const recommended = recommendSizeForItem(item, measurements);
  const selected =
    selectedSize && sizes.includes(selectedSize) ? selectedSize : recommended;

  if (!hasMeasurements(measurements)) {
    return makeFit(item, selected, recommended, "unknown", "Add measurements to check this piece.");
  }

  if ((selected && isOneSize(selected)) || sizes.every(isOneSize)) {
    return makeFit(
      item,
      selected,
      recommended,
      "one-size",
      "This piece is cut as one size. It should sit the same on most shoppers."
    );
  }

  if (!selected || !recommended) {
    return makeFit(item, selected, recommended, "unknown", "We could not map a size for this piece.");
  }

  const selectedIndex = sizes.indexOf(selected);
  const recommendedIndex = sizes.indexOf(recommended);
  if (selectedIndex < 0 || recommendedIndex < 0) {
    return makeFit(item, selected, recommended, "unknown", "This size chart does not line up yet.");
  }

  const delta = selectedIndex - recommendedIndex;
  if (delta === 0) {
    return makeFit(
      item,
      selected,
      recommended,
      "true",
      `Your measurements point to ${recommended}.`
    );
  }
  if (delta < 0) {
    return makeFit(
      item,
      selected,
      recommended,
      "too-small",
      `Your fit is ${recommended}. ${selected} will sit tight.`
    );
  }
  return makeFit(
    item,
    selected,
    recommended,
    "too-large",
    `Your fit is ${recommended}. ${selected} will hang loose.`
  );
}

export function fitOutfit(
  items: ClothingItem[],
  sizes: Partial<Record<ClothingSlot, string | null>>,
  measurements: ShopperMeasurements | null
): ItemFit[] {
  return items.map((item) => fitForItem(item, sizes[item.slot], measurements));
}

export function outfitFitSummary(fits: ItemFit[]): {
  verdict: FitVerdict;
  label: string;
  mixed: boolean;
} {
  const actionable = fits.filter((fit) => fit.verdict !== "one-size");
  if (actionable.length === 0 && fits.length > 0) {
    return { verdict: "one-size", label: VERDICT_LABEL["one-size"], mixed: false };
  }
  if (actionable.some((fit) => fit.verdict === "unknown") && actionable.every((fit) => fit.verdict === "unknown" || fit.verdict === "true")) {
    return { verdict: "unknown", label: VERDICT_LABEL.unknown, mixed: false };
  }
  const tight = actionable.some((fit) => fit.verdict === "too-small");
  const loose = actionable.some((fit) => fit.verdict === "too-large");
  const unknown = actionable.some((fit) => fit.verdict === "unknown");
  if (tight && !loose) return { verdict: "too-small", label: VERDICT_LABEL["too-small"], mixed: unknown };
  if (loose && !tight) return { verdict: "too-large", label: VERDICT_LABEL["too-large"], mixed: unknown };
  if (tight && loose) return { verdict: "too-small", label: "Mixed fit", mixed: true };
  if (unknown) return { verdict: "unknown", label: VERDICT_LABEL.unknown, mixed: false };
  return { verdict: "true", label: VERDICT_LABEL.true, mixed: false };
}

export function fitLabel(verdict: FitVerdict): string {
  return VERDICT_LABEL[verdict];
}

function makeFit(
  item: ClothingItem,
  selectedSize: string | null | undefined,
  recommendedSize: string | null,
  verdict: FitVerdict,
  detail: string
): ItemFit {
  return {
    itemId: item.id,
    slot: item.slot,
    selectedSize: selectedSize ?? null,
    recommendedSize,
    verdict,
    label: verdict === "true" && recommendedSize ? `${recommendedSize} · true` : VERDICT_LABEL[verdict],
    detail,
  };
}

function targetValue(
  item: ClothingItem,
  measurements: ShopperMeasurements
): number | null {
  if (item.slot === "top") return parseInches(measurements.chest);
  if (item.slot === "bottom") {
    const waist = parseInches(measurements.waist);
    if (waist) return waist;
    return letterChestOrWaist(item, parseInches(measurements.chest));
  }
  if (item.slot === "feet") return parseShoeSize(measurements.shoeSize);
  if (item.slot === "head") return parseHeightInches(measurements.height);
  if (item.kind === "chain") {
    const chest = parseInches(measurements.chest);
    if (!chest) return 20;
    if (chest <= 38) return 18;
    if (chest <= 42) return 20;
    return 22;
  }
  return null;
}

function mapSizeToTarget(item: ClothingItem, size: string): number | null {
  const n = normalizeSize(size);
  if (isOneSize(size)) return null;
  const numeric = Number.parseFloat(size);
  if (Number.isFinite(numeric) && /^-?\d+(\.\d+)?$/.test(n.replace("\"", ""))) {
    return numeric;
  }
  if (item.slot === "head" && COMBO_TO_HEIGHT[n] != null) return COMBO_TO_HEIGHT[n];
  if (item.slot === "bottom" && LETTER_TO_WAIST[n] != null) return LETTER_TO_WAIST[n];
  if (LETTER_TO_CHEST[n] != null) return LETTER_TO_CHEST[n];
  if (COMBO_TO_HEIGHT[n] != null) return COMBO_TO_HEIGHT[n];
  return Number.isFinite(numeric) ? numeric : null;
}

function letterChestOrWaist(item: ClothingItem, fallback: number | null): number | null {
  const sample = item.sizes?.[0] ?? "";
  if (LETTER_TO_WAIST[normalizeSize(sample)] != null) return fallback;
  return fallback;
}

function normalizeSize(size: string): string {
  return size.trim().toLowerCase().replace(/\s+/g, "").replace(/-/g, "");
}
