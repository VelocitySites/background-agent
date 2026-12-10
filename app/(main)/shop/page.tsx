"use client";

import { motion } from "framer-motion";
import { ModelViewer } from "@/components/shop/ModelViewer";
import { ClothingSelector } from "@/components/shop/ClothingSelector";
import { useModelState } from "@/hooks/useModelState";
import { Camera, ShoppingBag } from "lucide-react";
import type { ClothingSlot } from "@/types";

const CLOTHING_SLOTS: { slot: ClothingSlot; label: string; position: "left" | "right" }[] = [
  { slot: "head", label: "Headwear", position: "left" },
  { slot: "top", label: "Tops", position: "right" },
  { slot: "bottom", label: "Bottoms", position: "left" },
  { slot: "feet", label: "Footwear", position: "right" },
];

export default function ShopPage() {
  const {
    modelState,
    selectItem,
    removeItem,
    getSelectedProducts,
    getTotalPrice,
  } = useModelState();

  const selectedProducts = getSelectedProducts();
  const totalPrice = getTotalPrice();

  return (
    <div className="min-h-screen bg-brand-50 pt-20">
      {/* Header */}
      <div className="container-wide section-padding py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl text-brand-900">
              Create Your Look
            </h1>
            <p className="mt-2 text-brand-600">
              Try-on, size checks, and buying happen in the dressing room.
            </p>
            <a
              href="/shop/experience"
              className="mt-3 inline-flex rounded-full bg-accent-500 px-5 py-2 text-white hover:bg-accent-600"
            >
              Open the dressing room
            </a>
          </div>
          <a
            href="/try-on"
            className="flex items-center gap-2 px-4 py-2 bg-brand-900 text-white rounded-full hover:bg-brand-800 transition-colors"
          >
            <Camera className="w-4 h-4" />
            <span>Be the Model</span>
          </a>
        </div>
      </div>

      {/* Main Shopping Experience */}
      <div className="container-wide section-padding pb-12">
        <div className="relative flex items-start justify-center gap-4">
          {/* Left Selectors */}
          <div className="flex flex-col gap-4 pt-12">
            {CLOTHING_SLOTS.filter((s) => s.position === "left").map(
              ({ slot, label }) => (
                <ClothingSelector
                  key={slot}
                  slot={slot}
                  label={label}
                  selectedItem={modelState.selectedItems[slot]}
                  onSelect={(product, variant) => selectItem(slot, product, variant)}
                  onRemove={() => removeItem(slot)}
                />
              )
            )}
          </div>

          {/* Center Model */}
          <div className="flex-shrink-0">
            <ModelViewer
              modelState={modelState}
              className="w-[400px] h-[600px]"
            />
          </div>

          {/* Right Selectors */}
          <div className="flex flex-col gap-4 pt-12">
            {CLOTHING_SLOTS.filter((s) => s.position === "right").map(
              ({ slot, label }) => (
                <ClothingSelector
                  key={slot}
                  slot={slot}
                  label={label}
                  selectedItem={modelState.selectedItems[slot]}
                  onSelect={(product, variant) => selectItem(slot, product, variant)}
                  onRemove={() => removeItem(slot)}
                />
              )
            )}
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      {selectedProducts.length > 0 && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed bottom-0 left-0 right-0 bg-white border-t border-brand-200 shadow-lg"
        >
          <div className="container-wide section-padding py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-brand-600 text-sm">
                  {selectedProducts.length} items selected
                </p>
                <p className="font-display text-2xl text-brand-900">
                  ${totalPrice.toFixed(2)}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <a href="/shop/experience" className="px-6 py-3 text-brand-700 hover:text-brand-900 transition-colors">
                  Open dressing room
                </a>
                <a
                  href="/shop/experience"
                  className="flex items-center gap-2 px-6 py-3 bg-brand-900 text-white rounded-full hover:bg-brand-800 transition-colors"
                >
                  <ShoppingBag className="w-5 h-5" />
                  Try on and buy
                </a>
              </div>
            </div>
          </div>
        </motion.div>
      )}

    </div>
  );
}
