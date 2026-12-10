"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, ShoppingBag, Trash2 } from "lucide-react";
import { itemById, SLOT_LABELS, type ClothingItem } from "@/lib/shop/catalog";
import { LOOKS_EVENT, loadLooks, removeLook, type SavedLook } from "@/lib/shop/looks";
import {
  CART_EVENT,
  cartCount,
  cartItems,
  cartTotal,
  clearCart,
  loadCart,
  loadOrders,
  ORDERS_EVENT,
  placeOrder,
  removeFromCart,
  setCartQuantity,
  type CartLine,
  type PlacedOrder,
} from "@/lib/shop/cart";
import { fitForItem } from "@/lib/shop/fit";
import {
  hasMeasurements,
  loadMeasurements,
  MEASUREMENTS_EVENT,
  type ShopperMeasurements,
} from "@/lib/shop/measurements";
import { FitBadge } from "@/components/shop/FitBadge";

export default function CartPage() {
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [measurements, setMeasurements] = useState<ShopperMeasurements | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const syncLooks = () => setLooks(loadLooks());
    const syncCart = () => setLines(loadCart());
    const syncMeasurements = () => setMeasurements(loadMeasurements());
    const syncOrders = () => {
      const latest = loadOrders()[0] ?? null;
      if (latest && Date.now() - new Date(latest.createdAt).getTime() < 60_000) {
        setOrder((current) => current ?? latest);
      }
    };
    syncLooks();
    syncCart();
    syncMeasurements();
    syncOrders();
    window.addEventListener(LOOKS_EVENT, syncLooks);
    window.addEventListener(CART_EVENT, syncCart);
    window.addEventListener(MEASUREMENTS_EVENT, syncMeasurements);
    window.addEventListener(ORDERS_EVENT, syncOrders);
    return () => {
      window.removeEventListener(LOOKS_EVENT, syncLooks);
      window.removeEventListener(CART_EVENT, syncCart);
      window.removeEventListener(MEASUREMENTS_EVENT, syncMeasurements);
      window.removeEventListener(ORDERS_EVENT, syncOrders);
    };
  }, []);

  const bag = cartItems(lines);
  const total = cartTotal(lines);
  const count = cartCount(lines);

  const checkout = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (bag.length === 0) {
      setError("Your bag is empty.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Add an email so we can confirm the order.");
      return;
    }
    const placed = placeOrder(name, email);
    if (!placed) {
      setError("Could not place that order.");
      return;
    }
    setOrder(placed);
    setLines([]);
  };

  return (
    <div className="min-h-screen bg-brand-50 pb-24 pt-24">
      <div className="container-wide section-padding">
        <p className="text-sm uppercase tracking-[0.18em] text-accent-600">Bag and checkout</p>
        <h1 className="mt-2 font-display text-4xl text-brand-950 md:text-5xl">Your bag</h1>
        <p className="mt-4 max-w-2xl text-brand-700">
          Pieces you tried on and chose to buy land here, with the size that was on the figure.
          Saved looks stay below if you want to wear one again.
        </p>
        <Link
          href="/shop/experience"
          className="mt-4 inline-flex text-sm text-accent-700 underline-offset-4 hover:underline"
        >
          Continue dressing
        </Link>

        {order && (
          <div className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50 p-6">
            <p className="text-sm uppercase tracking-[0.16em] text-emerald-700">Order placed</p>
            <h2 className="mt-1 font-display text-2xl text-brand-950">Thanks, {order.name}</h2>
            <p className="mt-2 text-brand-700">
              Confirmation for {order.email}. Total ${order.total.toFixed(2)} · {order.items.length}{" "}
              {order.items.length === 1 ? "line" : "lines"}.
            </p>
            <Link
              href="/shop/experience"
              className="mt-4 inline-flex rounded-full bg-brand-900 px-5 py-2.5 text-sm text-white"
            >
              Back to the dressing room
            </Link>
          </div>
        )}

        {bag.length === 0 && !order ? (
          <div className="mt-12 rounded-3xl border border-brand-200 bg-white p-10 text-center">
            <ShoppingBag className="mx-auto h-8 w-8 text-brand-400" />
            <p className="mt-4 font-display text-2xl text-brand-900">Nothing in the bag yet</p>
            <p className="mt-2 text-brand-600">
              Dress the figure, check the fit, then say yes when we ask if you want to buy.
            </p>
            <Link
              href="/shop/experience"
              className="mt-6 inline-flex rounded-full bg-accent-500 px-6 py-3 text-white hover:bg-accent-600"
            >
              Open the dressing room
            </Link>
          </div>
        ) : bag.length > 0 ? (
          <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_20rem]">
            <ul className="space-y-4">
              {bag.map(({ line, item }) => {
                const fit = fitForItem(item, line.size, measurements);
                return (
                  <li
                    key={line.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-brand-200 bg-white p-5"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span
                        className="h-14 w-14 shrink-0 rounded-xl border border-brand-200"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-brand-950">{item.name}</p>
                        <p className="text-sm text-brand-500">
                          {item.brand} · {SLOT_LABELS[item.slot]} · {line.size}
                        </p>
                        <div className="mt-2">
                          <FitBadge verdict={fit.verdict} label={fit.label} surface="light" />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="text-sm text-brand-500">
                        Qty
                        <input
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(event) =>
                            setCartQuantity(line.id, Number(event.target.value) || 1)
                          }
                          className="ml-2 w-16 rounded-lg border border-brand-200 px-2 py-1 text-brand-900"
                        />
                      </label>
                      <p className="w-20 text-right font-medium text-brand-900">
                        ${(item.price * line.quantity).toFixed(2)}
                      </p>
                      <a
                        href={item.affiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-400 hover:text-accent-700"
                        aria-label={`Open ${item.name} on the maker site`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => removeFromCart(line.id)}
                        className="text-brand-400 hover:text-accent-700"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <aside className="h-fit rounded-3xl border border-brand-200 bg-white p-6">
              <p className="text-sm text-brand-500">
                {count} {count === 1 ? "item" : "items"}
              </p>
              <p className="font-display text-4xl text-brand-950">${total.toFixed(2)}</p>
              {!hasMeasurements(measurements) && (
                <Link href="/profile/measurements" className="mt-3 block text-sm text-accent-700 underline">
                  Add measurements to confirm fit
                </Link>
              )}
              <form onSubmit={checkout} className="mt-6 space-y-3">
                <label className="block">
                  <span className="mb-1 block text-sm text-brand-600">
                    Name <span className="text-brand-400">(optional)</span>
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="w-full rounded-xl border border-brand-200 px-3 py-2.5 text-brand-900 outline-none focus:border-accent-500"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm text-brand-600">Email</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="w-full rounded-xl border border-brand-200 px-3 py-2.5 text-brand-900 outline-none focus:border-accent-500"
                  />
                </label>
                {error && <p className="text-sm text-accent-700">{error}</p>}
                <button
                  type="submit"
                  className="w-full rounded-full bg-accent-500 py-3 font-medium text-white hover:bg-accent-600"
                >
                  Complete purchase
                </button>
              </form>
              <button
                type="button"
                onClick={() => clearCart()}
                className="mt-3 w-full text-sm text-brand-500 hover:text-brand-800"
              >
                Empty bag
              </button>
            </aside>
          </div>
        ) : null}

        <LooksSection looks={looks} />
      </div>
    </div>
  );
}

function LooksSection({ looks }: { looks: SavedLook[] }) {
  return (
    <section className="mt-16">
      <h2 className="font-display text-3xl text-brand-950">Saved looks</h2>
      <p className="mt-2 max-w-2xl text-brand-600">
        A look is the outfit on the figure. Wear it again in the dressing room, then buy from the bag.
      </p>
      {looks.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-brand-200 bg-white p-6">
          <p className="text-sm text-brand-600">No looks saved on this device yet.</p>
          <Link
            href="/shop/experience"
            className="mt-3 inline-flex text-sm text-accent-700 underline-offset-4 hover:underline"
          >
            Save one from the dressing room
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {looks.map((look) => {
            const items = look.itemIds
              .map((id) => itemById(id))
              .filter((item): item is ClothingItem => item !== null);
            const total = items.reduce((sum, item) => sum + item.price, 0);
            return (
              <article
                key={look.id}
                className="rounded-3xl border border-brand-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-2xl text-brand-950">{look.name}</h3>
                    <p className="mt-1 text-sm text-brand-500">
                      {new Date(look.createdAt).toLocaleString()} · ${total.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/shop/experience?look=${items.map((item) => item.id).join(",")}`}
                      className="rounded-full border border-brand-300 px-4 py-2 text-sm text-brand-800 hover:border-brand-900"
                    >
                      Wear it again
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeLook(look.id)}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm text-brand-500 hover:text-accent-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </button>
                  </div>
                </div>
                <ul className="mt-5 divide-y divide-brand-100">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-10 w-10 rounded-lg border border-brand-200"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>
                          <span className="block text-brand-900">{item.name}</span>
                          <span className="block text-sm text-brand-500">{item.brand}</span>
                        </span>
                      </div>
                      <span className="text-sm text-brand-700">${item.price}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
