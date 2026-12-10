import { loadAvatar, saveAvatar } from "./avatar";

export const MEASUREMENTS_STORAGE_KEY = "revolution_measurements";
export const MEASUREMENTS_EVENT = "revolution-measurements-changed";

export interface ShopperMeasurements {
  height: string;
  weight: string;
  chest: string;
  waist: string;
  hips: string;
  inseam: string;
  shoeSize: string;
}

export interface SizeRecommendations {
  tops: string;
  bottoms: string;
  outerwear: string;
  shoes: string;
  head: string;
  accessory: string;
}

export const EMPTY_MEASUREMENTS: ShopperMeasurements = {
  height: "",
  weight: "",
  chest: "",
  waist: "",
  hips: "",
  inseam: "",
  shoeSize: "",
};

export function loadMeasurements(): ShopperMeasurements | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(MEASUREMENTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ShopperMeasurements>;
    return {
      ...EMPTY_MEASUREMENTS,
      ...parsed,
    };
  } catch {
    return null;
  }
}

export function saveMeasurements(measurements: ShopperMeasurements) {
  localStorage.setItem(MEASUREMENTS_STORAGE_KEY, JSON.stringify(measurements));
  window.dispatchEvent(new Event(MEASUREMENTS_EVENT));
  syncAvatarBodyType(measurements);
}

export function hasMeasurements(
  measurements: ShopperMeasurements | null | undefined
): boolean {
  if (!measurements) return false;
  return Boolean(
    parseHeightInches(measurements.height) ||
      parseInches(measurements.chest) ||
      parseInches(measurements.waist) ||
      parseShoeSize(measurements.shoeSize)
  );
}

export function parseInches(value: string | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  const cm = trimmed.match(/^(\d+(?:\.\d+)?)\s*cm$/);
  if (cm) return Number(cm[1]) / 2.54;
  const match = trimmed.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n > 90 && n < 200) return n / 2.54;
  return n;
}

export function parseHeightInches(value: string | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  const cm = trimmed.match(/^(\d+(?:\.\d+)?)\s*cm$/);
  if (cm) return Number(cm[1]) / 2.54;
  const meters = trimmed.match(/^(\d+(?:\.\d+)?)\s*m(?:eters?)?$/);
  if (meters) return Number(meters[1]) * 39.3701;
  const feet = trimmed.match(
    /^(\d+)\s*(?:'|ft|feet)\s*(\d+(?:\.\d+)?)?\s*(?:"|in|inch|inches)?/
  );
  if (feet) {
    return Number(feet[1]) * 12 + Number(feet[2] || 0);
  }
  const inches = trimmed.match(/^(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")$/);
  if (inches) return Number(inches[1]);
  const bare = Number(trimmed);
  if (Number.isFinite(bare) && bare > 48 && bare < 90) return bare;
  return null;
}

export function parseWeightLbs(value: string | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  const kg = trimmed.match(/^(\d+(?:\.\d+)?)\s*kgs?$/);
  if (kg) return Number(kg[1]) * 2.20462;
  const match = trimmed.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseShoeSize(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.trim().match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= 36 && n <= 50) return n - 33;
  return n;
}

export function recommendSizes(
  measurements: ShopperMeasurements
): SizeRecommendations {
  const chest = parseInches(measurements.chest);
  const waist = parseInches(measurements.waist);
  const height = parseHeightInches(measurements.height);
  const shoe = parseShoeSize(measurements.shoeSize);
  const tops = letterFromChest(chest);
  return {
    tops,
    bottoms: numericFromWaist(waist),
    outerwear: tops,
    shoes: shoe ? formatShoe(shoe) : "10",
    head: headFromHeight(height),
    accessory: "One size",
  };
}

export function bodyTypeFromMeasurements(
  measurements: ShopperMeasurements
): number {
  const chest = parseInches(measurements.chest);
  const waist = parseInches(measurements.waist);
  const hips = parseInches(measurements.hips);
  const height = parseHeightInches(measurements.height);
  const weight = parseWeightLbs(measurements.weight);

  if (chest && waist && chest - waist >= 8 && chest >= 40) return 1;
  if (hips && waist && hips - waist >= 8) return 3;
  if (weight && height) {
    const bmi = (weight / (height * height)) * 703;
    if (bmi < 19) return 0;
    if (bmi >= 28) return 4;
  }
  if (chest && chest >= 46) return 4;
  if (chest && chest <= 35) return 0;
  return 2;
}

export function heightScaleFromMeasurements(
  measurements: ShopperMeasurements | null | undefined
): number {
  const inches = parseHeightInches(measurements?.height);
  if (!inches) return 1;
  return Math.min(1.12, Math.max(0.88, inches / 70));
}

function syncAvatarBodyType(measurements: ShopperMeasurements) {
  if (typeof window === "undefined") return;
  if (!hasMeasurements(measurements)) return;
  const avatar = loadAvatar();
  if (!avatar) return;
  const bodyType = bodyTypeFromMeasurements(measurements);
  if (avatar.bodyType === bodyType) return;
  saveAvatar({ ...avatar, bodyType });
}

function letterFromChest(chest: number | null): string {
  if (!chest) return "M";
  if (chest <= 34) return "XS";
  if (chest <= 37) return "S";
  if (chest <= 41) return "M";
  if (chest <= 44) return "L";
  return "XL";
}

function numericFromWaist(waist: number | null): string {
  if (!waist) return "32";
  const even = Math.round(waist / 2) * 2;
  return String(Math.min(36, Math.max(28, even)));
}

function headFromHeight(height: number | null): string {
  if (!height) return "M/L";
  if (height < 66) return "S/M";
  if (height < 72) return "M/L";
  return "L/XL";
}

function formatShoe(size: number): string {
  const rounded = Math.round(size * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
