"use client";

import { Ruler, X } from "lucide-react";
import type { ClothingItem } from "@/lib/shop/catalog";
import { SLOT_LABELS } from "@/lib/shop/catalog";
import { fitForItem, recommendSizeForItem } from "@/lib/shop/fit";
import type { ShopperMeasurements } from "@/lib/shop/measurements";
import { hasMeasurements } from "@/lib/shop/measurements";
import { cn } from "@/lib/utils";
import type { ClothingSlot } from "@/types";
import { FitBadge } from "@/components/shop/FitBadge";

const SLOTS: ClothingSlot[] = ["head", "top", "bottom", "feet", "accessory"];

interface TryOnDockProps {
  activeSlot: ClothingSlot;
  outfitItem: ClothingItem | null;
  catalog: ClothingItem[];
  selectedSize: string | null;
  measurements: ShopperMeasurements | null;
  onPickSlot: (slot: ClothingSlot) => void;
  onSelectItem: (item: ClothingItem) => void;
  onChooseSize: (size: string) => void;
  onClear: () => void;
  onAddMeasurements: () => void;
}

export function TryOnDock({
  activeSlot,
  outfitItem,
  catalog,
  selectedSize,
  measurements,
  onPickSlot,
  onSelectItem,
  onChooseSize,
  onClear,
  onAddMeasurements,
}: TryOnDockProps) {
  const measured = hasMeasurements(measurements);
  const recommended = outfitItem ? recommendSizeForItem(outfitItem, measurements) : null;
  const fit = outfitItem ? fitForItem(outfitItem, selectedSize, measurements) : null;

  return (
    <div className="border-t border-brand-700 bg-brand-950/95 backdrop-blur-lg">
      <div className="container-wide section-padding py-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              aria-pressed={activeSlot === slot}
              onClick={() => onPickSlot(slot)}
              className={cn(
                "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium sm:text-sm",
                activeSlot === slot
                  ? "bg-accent-500 text-white"
                  : "border border-brand-700 bg-brand-900 text-brand-300 hover:text-white"
              )}
            >
              {SLOT_LABELS[slot]}
            </button>
          ))}
          {outfitItem && (
            <button
              type="button"
              onClick={onClear}
              className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs text-brand-400 hover:bg-brand-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Take off
            </button>
          )}
        </div>

        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {catalog.map((item) => {
            const on = outfitItem?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                aria-pressed={on}
                className={cn(
                  "w-32 shrink-0 rounded-xl p-2 text-left sm:w-36",
                  on
                    ? "border-2 border-accent-500 bg-accent-500/15"
                    : "border border-brand-700 bg-brand-900 hover:border-brand-500"
                )}
              >
                <span
                  className="mb-1.5 block h-10 rounded-lg border border-white/10"
                  style={{ backgroundColor: item.color }}
                />
                <span className="block truncate text-sm text-white">{item.name}</span>
                <span className="mt-0.5 flex justify-between text-xs text-brand-400">
                  {item.brand}
                  <span className="text-accent-300">${item.price}</span>
                </span>
              </button>
            );
          })}
        </div>

        {outfitItem?.sizes && outfitItem.sizes.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.14em] text-brand-500">Size</span>
            {outfitItem.sizes.map((size) => {
              const rec = measured && recommended === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => onChooseSize(size)}
                  aria-pressed={selectedSize === size}
                  title={rec ? "Suggested from your measurements" : undefined}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs",
                    selectedSize === size
                      ? "bg-accent-500 text-white"
                      : "border border-brand-700 bg-brand-900 text-brand-300 hover:text-white",
                    rec && selectedSize !== size && "border-emerald-400/70 text-emerald-200"
                  )}
                >
                  {size}
                  {rec ? " · for you" : ""}
                </button>
              );
            })}
            {fit && (
              fit.verdict === "unknown" ? (
                <button
                  type="button"
                  onClick={onAddMeasurements}
                  className="inline-flex items-center gap-1 text-xs text-accent-300 underline-offset-4 hover:underline"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  {fit.label}
                </button>
              ) : (
                <FitBadge verdict={fit.verdict} label={fit.label} />
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
