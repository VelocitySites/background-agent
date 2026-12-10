"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Ruler, ShoppingBag } from "lucide-react";
import type { ClothingItem } from "@/lib/shop/catalog";
import { SLOT_LABELS } from "@/lib/shop/catalog";
import type { ItemFit } from "@/lib/shop/fit";
import { outfitFitSummary } from "@/lib/shop/fit";
import { FitBadge } from "@/components/shop/FitBadge";

interface BuyLookPromptProps {
  items: ClothingItem[];
  fits: ItemFit[];
  total: number;
  hasMeasurements: boolean;
  onBuy: () => void;
  onCheckout: () => void;
  onKeepDressing: () => void;
  onAddMeasurements?: () => void;
}

export function BuyLookPrompt({
  items,
  fits,
  total,
  hasMeasurements,
  onBuy,
  onCheckout,
  onKeepDressing,
  onAddMeasurements,
}: BuyLookPromptProps) {
  const summary = outfitFitSummary(fits);
  const fitById = new Map(fits.map((fit) => [fit.itemId, fit]));
  const warning =
    summary.verdict === "too-small" || summary.verdict === "too-large" || summary.mixed;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onKeepDressing}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 12 }}
        className="w-full max-w-lg rounded-3xl border border-brand-700 bg-gradient-to-b from-brand-800 to-brand-900 p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-look-title"
      >
        <p className="text-xs uppercase tracking-[0.18em] text-accent-400">Look assembled</p>
        <h2 id="buy-look-title" className="mt-1 font-display text-3xl text-white">
          Want to buy this look?
        </h2>
        <p className="mt-2 text-sm text-brand-300">
          Everything on the figure can go in your bag. Checkout is the same cart you already use.
        </p>

        <div className="mt-4 flex items-center gap-2">
          <FitBadge verdict={summary.verdict} label={summary.label} />
          {!hasMeasurements && (
            onAddMeasurements ? (
              <button
                type="button"
                onClick={onAddMeasurements}
                className="inline-flex items-center gap-1 text-xs text-accent-300 underline-offset-4 hover:underline"
              >
                <Ruler className="h-3.5 w-3.5" />
                Add measurements
              </button>
            ) : (
              <Link
                href="/profile/measurements"
                className="inline-flex items-center gap-1 text-xs text-accent-300 underline-offset-4 hover:underline"
              >
                <Ruler className="h-3.5 w-3.5" />
                Add measurements
              </Link>
            )
          )}
        </div>
        {warning && (
          <p className="mt-3 rounded-xl border border-accent-500/30 bg-accent-500/10 px-3 py-2 text-sm text-accent-100">
            Check the sizes before you pay. At least one piece is not a true fit.
          </p>
        )}

        <ul className="mt-5 max-h-72 space-y-2 overflow-y-auto">
          {items.map((item) => {
            const fit = fitById.get(item.id);
            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-brand-800/70 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-10 w-10 shrink-0 rounded-lg border border-white/10"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-white">{item.name}</span>
                    <span className="block text-xs text-brand-400">
                      {SLOT_LABELS[item.slot]} · {fit?.selectedSize ?? "—"}
                    </span>
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {fit && <FitBadge verdict={fit.verdict} label={fit.label} />}
                  <span className="text-sm text-accent-300">${item.price}</span>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 flex items-center justify-between border-t border-brand-700 pt-4">
          <div>
            <p className="text-sm text-brand-400">Together</p>
            <p className="font-display text-3xl text-white">${total.toFixed(2)}</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onKeepDressing}
            className="flex-1 rounded-full px-4 py-3 text-sm text-brand-300 hover:bg-brand-800 hover:text-white"
          >
            Keep dressing
          </button>
          <button
            type="button"
            onClick={onBuy}
            className="flex-1 rounded-full border border-brand-500 px-4 py-3 text-sm text-white hover:bg-brand-800"
          >
            Add to bag
          </button>
          <button
            type="button"
            onClick={onCheckout}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-accent-500 px-4 py-3 text-sm font-medium text-white hover:bg-accent-600"
          >
            <ShoppingBag className="h-4 w-4" />
            Checkout
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
