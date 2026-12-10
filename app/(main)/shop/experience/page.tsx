"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Shuffle,
  Camera,
  Undo2,
  Volume2,
  VolumeX,
  Keyboard,
  Check,
  Ruler,
  ScanSearch,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ParticleBackground } from "@/components/shop/ParticleBackground";
import { DressedFigure } from "@/components/shop/DressedFigure";
import { OnboardingTutorial } from "@/components/shop/OnboardingTutorial";
import { OutfitPresets } from "@/components/shop/OutfitPresets";
import { CompleteTheLook } from "@/components/shop/CompleteTheLook";
import { EnhancedCheckoutBar } from "@/components/shop/EnhancedCheckoutBar";
import { DeepDive } from "@/components/shop/DeepDive";
import { PieceQuickMenu } from "@/components/shop/PieceQuickMenu";
import {
  INVENTORY,
  STYLE_TO_LOOK,
  defaultOutfit,
  emptyOutfit,
  itemById,
  itemsForSlot,
  outfitFromPreset,
  outfitItemIds,
  outfitTotal,
  randomOutfit,
  type ClothingItem,
  type SelectedOutfit,
} from "@/lib/shop/catalog";
import { loadAvatar, type AvatarConfig } from "@/lib/shop/avatar";
import { addLook } from "@/lib/shop/looks";
import { addOutfitToCart, loadCart, restoreCart } from "@/lib/shop/cart";
import {
  hasMeasurements,
  loadMeasurements,
  MEASUREMENTS_EVENT,
  type ShopperMeasurements,
} from "@/lib/shop/measurements";
import { fitOutfit, outfitFitSummary, pickDefaultSize } from "@/lib/shop/fit";
import { BuyLookPrompt } from "@/components/shop/BuyLookPrompt";
import { FitBadge } from "@/components/shop/FitBadge";
import { MeasurementsSheet } from "@/components/shop/MeasurementsSheet";
import { TryOnDock } from "@/components/shop/TryOnDock";
import type { ClothingSlot } from "@/types";

const TUTORIAL_STORAGE_KEY = "revolution_tutorial_completed";
const SOUND_STORAGE_KEY = "revolution_sound_enabled";
const DEEP_DIVE_KEY = "revolution_deep_dive";
const SESSION_OUTFIT_KEY = "revolution_session_outfit";
const DRESS_SLOTS = ["head", "top", "bottom", "feet", "accessory"] as const;

type OutfitSizes = Record<ClothingSlot, string | null>;

function emptySizes(): OutfitSizes {
  return { head: null, top: null, bottom: null, feet: null, accessory: null };
}

function sizesForOutfit(
  outfit: SelectedOutfit,
  measurements: ShopperMeasurements | null
): OutfitSizes {
  const sizes = emptySizes();
  (Object.keys(sizes) as ClothingSlot[]).forEach((slot) => {
    const item = outfit[slot];
    sizes[slot] = item ? pickDefaultSize(item, measurements) : null;
  });
  return sizes;
}

function loadSessionOutfit(): { outfit: SelectedOutfit; sizes: OutfitSizes } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SESSION_OUTFIT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ids?: string[]; sizes?: OutfitSizes };
    if (!Array.isArray(parsed.ids) || parsed.ids.length === 0) return null;
    const outfit = emptyOutfit();
    parsed.ids.forEach((id) => {
      const item = itemById(id);
      if (item) outfit[item.slot] = item;
    });
    return { outfit, sizes: { ...emptySizes(), ...(parsed.sizes ?? {}) } };
  } catch {
    return null;
  }
}

export default function ShopExperiencePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [outfit, setOutfit] = useState<SelectedOutfit>(defaultOutfit);
  const [outfitHistory, setOutfitHistory] = useState<SelectedOutfit[]>([]);
  const [sizes, setSizes] = useState<OutfitSizes>(() => sizesForOutfit(defaultOutfit(), null));
  const [activeSlot, setActiveSlot] = useState<ClothingSlot | null>("top");
  const [avatar, setAvatar] = useState<AvatarConfig | null>(null);
  const [measurements, setMeasurements] = useState<ShopperMeasurements | null>(null);
  const [showBuyPrompt, setShowBuyPrompt] = useState(false);
  const [showMeasure, setShowMeasure] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [dismissedLook, setDismissedLook] = useState<string | null>(null);
  const [baggedLook, setBaggedLook] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [hint, setHint] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [showKeyboardHints, setShowKeyboardHints] = useState(false);
  const [notice, setNotice] = useState<{
    text: string;
    href?: string;
    hrefLabel?: string;
    onUndo?: () => void;
  } | null>(null);
  const [deepDive, setDeepDive] = useState(false);
  const [menuItem, setMenuItem] = useState<ClothingItem | null>(null);
  const [diveItem, setDiveItem] = useState<ClothingItem | null>(null);
  const outfitRef = useRef(outfit);
  const historyRef = useRef(outfitHistory);
  const measurementsRef = useRef(measurements);
  const clickTimer = useRef<number | null>(null);
  outfitRef.current = outfit;
  historyRef.current = outfitHistory;
  measurementsRef.current = measurements;

  useEffect(() => {
    setReady(true);
    const tutorialCompleted = localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (!tutorialCompleted) {
      setHint(true);
    }
    setSoundEnabled(localStorage.getItem(SOUND_STORAGE_KEY) === "true");
    setDeepDive(localStorage.getItem(DEEP_DIVE_KEY) === "true");
    setAvatar(loadAvatar());
    const savedMeasurements = loadMeasurements();
    setMeasurements(savedMeasurements);

    const params = new URLSearchParams(window.location.search);
    const look = params.get("look");
    const style = params.get("style");
    const slot = params.get("slot");
    const saved = loadAvatar();
    const styleKey = (style || saved?.startingStyle || "").toLowerCase();
    const presetId = look || STYLE_TO_LOOK[styleKey];

    if (presetId === "random") {
      const next = randomOutfit();
      setOutfit(next);
      setSizes(sizesForOutfit(next, savedMeasurements));
    } else if (presetId) {
      const next = outfitFromPreset(presetId) ?? outfitFromItemList(presetId);
      if (next) {
        setOutfit(next);
        setSizes(sizesForOutfit(next, savedMeasurements));
      }
    } else {
      const session = loadSessionOutfit();
      if (session) {
        setOutfit(session.outfit);
        setSizes(session.sizes);
      } else {
        setSizes(sizesForOutfit(defaultOutfit(), savedMeasurements));
      }
    }

    if (
      slot === "head" ||
      slot === "top" ||
      slot === "bottom" ||
      slot === "feet" ||
      slot === "accessory"
    ) {
      setActiveSlot(slot);
    }

    const onAvatar = () => setAvatar(loadAvatar());
    const onMeasurements = () => setMeasurements(loadMeasurements());
    window.addEventListener("revolution-avatar-changed", onAvatar);
    window.addEventListener(MEASUREMENTS_EVENT, onMeasurements);
    return () => {
      window.removeEventListener("revolution-avatar-changed", onAvatar);
      window.removeEventListener(MEASUREMENTS_EVENT, onMeasurements);
    };
  }, []);

  const playSound = useCallback(
    (type: "select" | "remove" | "shuffle") => {
      if (!soundEnabled || typeof window === "undefined") return;
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = type === "shuffle" ? 520 : type === "remove" ? 220 : 660;
      gain.gain.value = 0.03;
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
      oscillator.stop(ctx.currentTime + 0.12);
      oscillator.onended = () => ctx.close();
    },
    [soundEnabled]
  );

  const remember = useCallback(() => {
    const current = outfitRef.current;
    setOutfitHistory((prev) => [...prev.slice(-9), current]);
  }, []);

  const selectItem = useCallback(
    (item: ClothingItem) => {
      remember();
      setOutfit((prev) => ({ ...prev, [item.slot]: item }));
      setSizes((prev) => ({
        ...prev,
        [item.slot]: pickDefaultSize(item, measurementsRef.current),
      }));
      setActiveSlot(item.slot);
      setDirty(true);
      playSound("select");
    },
    [playSound, remember]
  );

  const clearSlot = useCallback(
    (slot: ClothingSlot) => {
      remember();
      setOutfit((prev) => ({ ...prev, [slot]: null }));
      setSizes((prev) => ({ ...prev, [slot]: null }));
      setDirty(true);
      playSound("remove");
    },
    [playSound, remember]
  );

  const applyOutfit = useCallback(
    (next: SelectedOutfit, sound: "select" | "shuffle" = "shuffle") => {
      remember();
      const resolved = { ...next, accessory: next.accessory ?? null };
      setOutfit(resolved);
      setSizes(sizesForOutfit(resolved, measurementsRef.current));
      setDirty(true);
      playSound(sound);
    },
    [playSound, remember]
  );

  const chooseSize = useCallback((slot: ClothingSlot, size: string) => {
    setSizes((prev) => ({ ...prev, [slot]: size }));
    setDirty(true);
  }, []);

  const undoOutfit = useCallback(() => {
    const history = historyRef.current;
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setOutfitHistory((prev) => prev.slice(0, -1));
    setOutfit(previous);
    setSizes(sizesForOutfit(previous, measurementsRef.current));
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const keyMap: Record<string, number> = { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4 };
      if (event.key in keyMap) {
        const slot = DRESS_SLOTS[keyMap[event.key]];
        setActiveSlot(slot);
      } else if (event.key === "Escape") {
        setShowBuyPrompt(false);
        setShowMeasure(false);
        setMenuItem(null);
        setDiveItem(null);
      } else if (event.key === "r" || event.key === "R") {
        applyOutfit(randomOutfit());
      } else if (event.key === "u" || event.key === "U") {
        undoOutfit();
      } else if (event.key === "?" || (event.key === "/" && event.shiftKey)) {
        setShowKeyboardHints((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [applyOutfit, undoOutfit]);

  const items = Object.values(outfit).filter((item): item is ClothingItem => item !== null);
  const total = outfitTotal(outfit);
  const fits = fitOutfit(items, sizes, measurements);
  const lookKey = outfitItemIds(outfit).join("|");
  const lookAssembled = Boolean(outfit.top && outfit.bottom) && items.length >= 3;
  const lookReady = dirty && lookAssembled && dismissedLook !== lookKey;

  useEffect(() => {
    if (!ready) return;
    sessionStorage.setItem(
      SESSION_OUTFIT_KEY,
      JSON.stringify({ ids: outfitItemIds(outfit), sizes })
    );
  }, [outfit, sizes, ready]);
  const fitSummary = outfitFitSummary(fits);
  const measured = hasMeasurements(measurements);

  const flash = (
    text: string,
    extra?: { href?: string; hrefLabel?: string; onUndo?: () => void }
  ) => {
    setNotice({ text, ...extra });
    window.setTimeout(() => setNotice(null), extra?.onUndo ? 6000 : 2400);
  };

  const saveCurrentLook = (quiet = false) => {
    if (items.length === 0) return;
    addLook(outfitItemIds(outfit), items.map((item) => item.brand).slice(0, 2).join(" + "));
    if (!quiet) flash("Saved to your looks");
  };

  const shareLook = async () => {
    const summary = items
      .map((item) => `${item.brand} ${item.name} — $${item.price}\n${item.affiliateUrl}`)
      .join("\n\n");
    const text = summary || "An empty look.";
    try {
      await navigator.clipboard.writeText(text);
      flash("Copied the pieces and links");
    } catch {
      flash("Couldn't copy from this browser");
    }
  };

  const openCheckout = () => {
    if (items.length === 0) return;
    setShowBuyPrompt(true);
  };

  const cartLines = () =>
    items.map((item) => ({
      itemId: item.id,
      size: sizes[item.slot] || pickDefaultSize(item, measurements),
    }));

  const addLookToBag = () => {
    if (items.length === 0) return;
    const previous = loadCart();
    saveCurrentLook(true);
    addOutfitToCart(cartLines());
    setShowBuyPrompt(false);
    setDismissedLook(lookKey);
    setBaggedLook(lookKey);
    flash("In your bag", {
      href: "/cart",
      hrefLabel: "View bag",
      onUndo: () => {
        restoreCart(previous);
        setBaggedLook(null);
        flash("Removed from bag");
      },
    });
  };

  const checkoutLook = () => {
    if (items.length === 0) return;
    saveCurrentLook();
    if (baggedLook !== lookKey) addOutfitToCart(cartLines());
    setShowBuyPrompt(false);
    setDismissedLook(lookKey);
    setBaggedLook(lookKey);
    router.push("/cart");
  };

  const keepDressing = () => {
    setShowBuyPrompt(false);
    setDismissedLook(lookKey);
  };

  const handleSlotClick = (slot: ClothingSlot) => {
    if (!deepDive) {
      setActiveSlot(slot);
      return;
    }
    if (clickTimer.current) {
      window.clearTimeout(clickTimer.current);
      clickTimer.current = null;
      return;
    }
    clickTimer.current = window.setTimeout(() => {
      clickTimer.current = null;
      setActiveSlot(slot);
    }, 230);
  };

  const handlePieceDoubleClick = (slot: ClothingSlot) => {
    if (clickTimer.current) {
      window.clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }
    if (!deepDive) return;
    const item = outfitRef.current[slot];
    if (!item) return;
    setMenuItem(item);
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-950 via-brand-900 to-brand-950">
        <p className="text-brand-400">Opening the dressing room…</p>
      </div>
    );
  }

  return (
    <div className={cn(
      "relative min-h-screen overflow-hidden bg-gradient-to-b from-brand-950 via-brand-900 to-brand-950 text-white",
      hint && !showTutorial ? "pt-32" : "pt-20"
    )}>
      <ParticleBackground />

      {showTutorial && (
        <OnboardingTutorial
          onComplete={() => {
            localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
            setShowTutorial(false);
            setHint(false);
          }}
          onSkip={() => {
            localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
            setShowTutorial(false);
            setHint(false);
          }}
        />
      )}

      <div className="fixed left-0 right-0 top-16 z-40 border-b border-brand-800/50 bg-brand-950/80 backdrop-blur-md">
        <div className="container-wide section-padding flex items-center justify-between py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/shop/create-avatar"
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm",
                avatar
                  ? "text-brand-300 hover:text-white"
                  : "bg-accent-500/20 text-accent-200 hover:bg-accent-500/30"
              )}
            >
              <Camera className="h-4 w-4" />
              <span className="hidden sm:inline">{avatar ? "You" : "Make this you"}</span>
              <span className="sm:hidden">You</span>
            </Link>
            <span className="text-brand-700">→</span>
            <span className="text-xs text-white sm:text-sm">Try on</span>
            <span className="text-brand-700">→</span>
            <button
              type="button"
              onClick={openCheckout}
              disabled={items.length === 0}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs sm:text-sm",
                lookReady
                  ? "bg-accent-500 text-white"
                  : "text-brand-300 hover:text-white disabled:opacity-40"
              )}
            >
              Buy
            </button>
            <button
              type="button"
              onClick={() => setShowMeasure(true)}
              className={cn(
                "hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:inline-flex sm:text-sm",
                measured ? "text-brand-300 hover:text-white" : "text-accent-300 hover:text-white"
              )}
            >
              <Ruler className="h-4 w-4" />
              {measured ? "Fit ready" : "Add fit"}
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={undoOutfit}
              disabled={outfitHistory.length === 0}
              className="flex items-center gap-1.5 text-sm text-brand-400 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title="Undo (U)"
            >
              <Undo2 className="h-4 w-4" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              onClick={() => applyOutfit(randomOutfit())}
              className="group flex items-center gap-1.5 text-sm text-brand-400 transition-colors hover:text-white"
              title="Randomize (R)"
            >
              <Shuffle className="h-4 w-4 transition-transform duration-500 group-hover:rotate-180" />
              <span className="hidden sm:inline">Shuffle</span>
            </button>
            <button
              type="button"
              onClick={() => saveCurrentLook()}
              className="group flex items-center gap-1.5 text-sm text-brand-400 transition-colors hover:text-white"
            >
              <Heart className="h-4 w-4 transition-all group-hover:scale-110 group-hover:text-red-400" />
              <span className="hidden sm:inline">Save look</span>
            </button>
            <div className="hidden h-4 w-px bg-brand-700 sm:block" />
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                localStorage.setItem(SOUND_STORAGE_KEY, String(next));
              }}
              className="p-2 text-brand-400 transition-colors hover:text-white"
              title={soundEnabled ? "Mute" : "Sound on"}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeepDive((current) => {
                  const next = !current;
                  localStorage.setItem(DEEP_DIVE_KEY, String(next));
                  if (!next) setMenuItem(null);
                  return next;
                });
              }}
              aria-pressed={deepDive}
              className={cn(
                "hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:inline-flex",
                deepDive ? "bg-accent-500 text-white" : "text-brand-400 hover:text-white"
              )}
              title="Read a piece instead of only wearing it"
            >
              <ScanSearch className="h-4 w-4" />
              Deep dive
            </button>
            <button
              type="button"
              onClick={() => setShowKeyboardHints((prev) => !prev)}
              className="hidden p-2 text-brand-400 transition-colors hover:text-white sm:block"
              title="Keyboard shortcuts"
            >
              <Keyboard className="h-4 w-4" />
            </button>
          </div>
        </div>
        {hint && !showTutorial && (
          <div className="container-wide section-padding flex items-center justify-between gap-3 border-t border-brand-800 py-2 text-sm text-brand-200">
            <p>Tap a slot at the bottom to try a piece on. Size and fit show before you buy.</p>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="text-brand-400 hover:text-white"
              >
                More
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
                  setHint(false);
                }}
                className="rounded-full bg-white px-3 py-1 text-xs text-brand-950"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showKeyboardHints && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed left-1/2 top-32 z-50 -translate-x-1/2 rounded-xl border border-brand-700 bg-brand-800/95 p-4 shadow-2xl backdrop-blur-sm"
          >
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <Hint keys="1–5" label="Pick a slot" />
              <Hint keys="R" label="Shuffle" />
              <Hint keys="U" label="Undo" />
              <Hint keys="Esc" label="Close" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            aria-live="polite"
            className="fixed left-1/2 top-32 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white px-4 py-2 text-sm text-brand-900 shadow-xl"
          >
            <Check className="h-4 w-4 text-accent-600" />
            {notice.text}
            {notice.href && (
              <Link href={notice.href} className="font-medium text-accent-700 underline">
                {notice.hrefLabel ?? "Open"}
              </Link>
            )}
            {notice.onUndo && (
              <button type="button" onClick={notice.onUndo} className="font-medium text-brand-700 underline">
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 pb-[22rem] pt-10">
        <div className="container-wide section-padding">
          <div className="flex flex-col items-start gap-8 lg:flex-row">
            <div className="hidden w-56 shrink-0 flex-col gap-4 overflow-y-auto xl:flex xl:max-h-[calc(100vh-22rem)]">
              <OutfitPresets inventory={INVENTORY} onApplyPreset={(next) => applyOutfit(next as SelectedOutfit)} />
              <CompleteTheLook
                currentOutfit={outfit}
                inventory={INVENTORY}
                onAddItem={selectItem}
              />
            </div>

            <div className="flex flex-1 justify-center">
              <div className="w-full max-w-3xl">
              <div className="mb-4 xl:hidden">
                <OutfitPresets
                  inventory={INVENTORY}
                  defaultExpanded={false}
                  onApplyPreset={(next) => applyOutfit(next as SelectedOutfit)}
                />
              </div>
              <div className="relative h-[380px] w-full sm:h-[460px]">
                <DressedFigure
                  outfit={outfit}
                  avatar={avatar}
                  measurements={measurements}
                  activeSlot={activeSlot}
                  deepDive={deepDive}
                  orbit
                  onSlotClick={handleSlotClick}
                  onPieceDoubleClick={handlePieceDoubleClick}
                  className="absolute left-1/2 top-0 h-[380px] w-64 -translate-x-1/2 sm:h-[460px] sm:w-72"
                />
              </div>
                <p className="mx-auto mt-3 max-w-sm text-center text-xs text-brand-400">
                  {avatar?.photoUrl
                    ? "Your photo is the face from the front."
                    : measured
                      ? "Sizes are checked against your measurements."
                      : "Add measurements to see too small / true / too large."}
                </p>
              </div>
            </div>

            <div className="hidden w-60 shrink-0 xl:block">
              <div className="rounded-2xl border border-brand-700/60 bg-brand-900/50 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-accent-400">This look</p>
                <p className="mt-2 font-display text-3xl text-white">${total.toFixed(0)}</p>
                <p className="mt-1 text-sm text-brand-400">
                  {items.length === 0
                    ? "Nothing on yet."
                    : `${items.length} partner ${items.length === 1 ? "piece" : "pieces"}`}
                </p>
                <ul className="mt-4 space-y-2">
                  {items.map((item) => {
                    const fit = fits.find((entry) => entry.itemId === item.id);
                    return (
                      <li key={item.id} className="flex items-center gap-2 text-sm">
                        <span
                          className="h-3 w-3 rounded-full border border-white/20"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="min-w-0 flex-1 truncate text-brand-100">{item.name}</span>
                        {fit && <FitBadge verdict={fit.verdict} label={fit.selectedSize ?? fit.label} />}
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-xs text-brand-500">{fitSummary.label}</p>
                {!measured && (
                  <button
                    type="button"
                    onClick={() => setShowMeasure(true)}
                    className="mt-3 inline-flex items-center gap-1 text-xs text-accent-300 underline-offset-4 hover:underline"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    Add measurements without leaving
                  </button>
                )}
                <Link
                  href="/cart"
                  className="mt-4 inline-flex text-sm text-brand-300 underline-offset-4 hover:text-white hover:underline"
                >
                  Open bag
                </Link>
              </div>
            </div>
          </div>

        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-40">
        <TryOnDock
          activeSlot={activeSlot ?? "top"}
          outfitItem={outfit[activeSlot ?? "top"]}
          catalog={itemsForSlot(activeSlot ?? "top")}
          selectedSize={sizes[activeSlot ?? "top"]}
          measurements={measurements}
          onPickSlot={setActiveSlot}
          onSelectItem={selectItem}
          onChooseSize={(size) => chooseSize(activeSlot ?? "top", size)}
          onClear={() => clearSlot(activeSlot ?? "top")}
          onAddMeasurements={() => setShowMeasure(true)}
        />
        <EnhancedCheckoutBar
          embedded
          items={items}
          onRemoveItem={clearSlot}
          onCheckout={openCheckout}
          onShare={shareLook}
          fitLabel={fitSummary.label}
          lookReady={lookReady}
        />
      </div>

      <AnimatePresence>
        {menuItem && (
          <PieceQuickMenu
            item={menuItem}
            onClose={() => setMenuItem(null)}
            onLookCloser={() => {
              setDiveItem(menuItem);
              setMenuItem(null);
            }}
            onSwap={() => {
              setActiveSlot(menuItem.slot);
              setMenuItem(null);
            }}
            onRemove={() => {
              clearSlot(menuItem.slot);
              setMenuItem(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {diveItem && <DeepDive item={diveItem} onClose={() => setDiveItem(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {showMeasure && (
          <MeasurementsSheet
            initial={measurements}
            onSaved={(next) => {
              setMeasurements(next);
              setSizes(sizesForOutfit(outfit, next));
              setShowMeasure(false);
              flash("Fit updated from your measurements");
            }}
            onClose={() => setShowMeasure(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showBuyPrompt && items.length > 0 && (
          <BuyLookPrompt
            items={items}
            fits={fits}
            total={total}
            hasMeasurements={measured}
            onBuy={addLookToBag}
            onCheckout={checkoutLook}
            onKeepDressing={keepDressing}
            onAddMeasurements={() => {
              setShowBuyPrompt(false);
              setShowMeasure(true);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function outfitFromItemList(value: string): SelectedOutfit | null {
  const next = emptyOutfit();
  let found = false;
  value.split(",").forEach((id) => {
    const item = itemById(id.trim());
    if (!item) return;
    next[item.slot] = item;
    found = true;
  });
  return found ? next : null;
}

function Hint({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <kbd className="rounded bg-brand-700 px-2 py-0.5 text-xs">{keys}</kbd>
      <span className="text-brand-300">{label}</span>
    </div>
  );
}
