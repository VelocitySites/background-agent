"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Ruler, X } from "lucide-react";
import {
  EMPTY_MEASUREMENTS,
  recommendSizes,
  saveMeasurements,
  type ShopperMeasurements,
} from "@/lib/shop/measurements";

const FIELDS: { key: keyof ShopperMeasurements; label: string; placeholder: string }[] = [
  { key: "height", label: "Height", placeholder: "5'10\"" },
  { key: "weight", label: "Weight", placeholder: "165 lbs" },
  { key: "chest", label: "Chest", placeholder: "40\"" },
  { key: "waist", label: "Waist", placeholder: "32\"" },
  { key: "hips", label: "Hips", placeholder: "38\"" },
  { key: "inseam", label: "Inseam", placeholder: "32\"" },
  { key: "shoeSize", label: "Shoe size", placeholder: "10" },
];

interface MeasurementsSheetProps {
  initial: ShopperMeasurements | null;
  onSaved: (next: ShopperMeasurements) => void;
  onClose: () => void;
}

export function MeasurementsSheet({ initial, onSaved, onClose }: MeasurementsSheetProps) {
  const [draft, setDraft] = useState<ShopperMeasurements>(initial ?? EMPTY_MEASUREMENTS);
  const [error, setError] = useState<string | null>(null);
  const [focusKey] = useState(
    () =>
      FIELDS.find((field) => !(initial ?? EMPTY_MEASUREMENTS)[field.key].trim())?.key ?? "height"
  );

  const save = () => {
    const filled = Object.values(draft).some((value) => value.trim());
    if (!filled) {
      setError("Enter at least height, chest, waist, or shoe size.");
      return;
    }
    saveMeasurements(draft);
    onSaved(draft);
  };

  const recs = recommendSizes(draft);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 sm:items-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 16, opacity: 0 }}
        className="w-full max-w-lg rounded-3xl border border-brand-700 bg-brand-950 p-5 text-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="measure-title"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-accent-400">
              <Ruler className="h-3.5 w-3.5" />
              Stay in the dressing room
            </p>
            <h2 id="measure-title" className="mt-1 font-display text-2xl">
              Your measurements
            </h2>
            <p className="mt-1 text-sm text-brand-400">
              We compare each piece to these numbers and show too small, true, or too large before you buy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-brand-400 hover:bg-brand-800 hover:text-white"
            aria-label="Close measurements"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map(({ key, label, placeholder }) => (
            <label key={key} className="block text-sm">
              <span className="mb-1 block text-brand-300">{label}</span>
              <input
                value={draft[key]}
                placeholder={placeholder}
                autoFocus={key === focusKey}
                inputMode={key === "shoeSize" ? "decimal" : "text"}
                onChange={(event) => {
                  setDraft({ ...draft, [key]: event.target.value });
                  setError(null);
                }}
                className="w-full rounded-xl border border-brand-700 bg-brand-900 px-3 py-2 text-white outline-none placeholder:text-brand-600 focus:border-accent-500"
              />
            </label>
          ))}
        </div>

        <p className="mt-3 text-xs text-brand-500">
          Suggested sizes from what you typed: tops {recs.tops} · bottoms {recs.bottoms} · shoes {recs.shoes}
        </p>
        {error && <p className="mt-2 text-sm text-accent-300">{error}</p>}

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-full px-4 py-3 text-sm text-brand-300 hover:bg-brand-800"
          >
            Keep dressing
          </button>
          <button
            type="button"
            onClick={save}
            className="flex-1 rounded-full bg-accent-500 px-4 py-3 text-sm font-medium text-white hover:bg-accent-600"
          >
            Save and see fit
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
