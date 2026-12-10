import { itemById, type ClothingItem } from "./catalog";

export const CART_STORAGE_KEY = "revolution_cart";
export const CART_EVENT = "revolution-cart-changed";
export const ORDERS_STORAGE_KEY = "revolution_orders";
export const ORDERS_EVENT = "revolution-orders-changed";

export interface CartLine {
  id: string;
  itemId: string;
  size: string;
  quantity: number;
  addedAt: string;
}

export interface PlacedOrder {
  id: string;
  name: string;
  email: string;
  items: CartLine[];
  total: number;
  createdAt: string;
}

export function loadCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartLine[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (line) => line && typeof line.itemId === "string" && typeof line.size === "string"
    );
  } catch {
    return [];
  }
}

export function addToCart(itemId: string, size: string, quantity = 1): CartLine[] {
  const cart = loadCart();
  const id = lineId(itemId, size);
  const existing = cart.find((line) => line.id === id);
  const next = existing
    ? cart.map((line) =>
        line.id === id ? { ...line, quantity: line.quantity + quantity } : line
      )
    : [
        {
          id,
          itemId,
          size,
          quantity,
          addedAt: new Date().toISOString(),
        },
        ...cart,
      ];
  persistCart(next);
  return next;
}

export function addOutfitToCart(
  lines: { itemId: string; size: string }[]
): CartLine[] {
  let cart = loadCart();
  for (const line of lines) {
    const id = lineId(line.itemId, line.size);
    const existing = cart.find((entry) => entry.id === id);
    cart = existing
      ? cart.map((entry) =>
          entry.id === id ? { ...entry, quantity: entry.quantity + 1 } : entry
        )
      : [
          {
            id,
            itemId: line.itemId,
            size: line.size,
            quantity: 1,
            addedAt: new Date().toISOString(),
          },
          ...cart,
        ];
  }
  persistCart(cart);
  return cart;
}

export function removeFromCart(id: string): CartLine[] {
  const next = loadCart().filter((line) => line.id !== id);
  persistCart(next);
  return next;
}

export function setCartQuantity(id: string, quantity: number): CartLine[] {
  const next =
    quantity <= 0
      ? loadCart().filter((line) => line.id !== id)
      : loadCart().map((line) => (line.id === id ? { ...line, quantity } : line));
  persistCart(next);
  return next;
}

export function clearCart(): CartLine[] {
  persistCart([]);
  return [];
}

export function restoreCart(lines: CartLine[]): CartLine[] {
  persistCart(lines);
  return lines;
}

export function cartCount(cart: CartLine[] = loadCart()): number {
  return cart.reduce((sum, line) => sum + line.quantity, 0);
}

export function cartItems(
  cart: CartLine[] = loadCart()
): { line: CartLine; item: ClothingItem }[] {
  return cart
    .map((line) => {
      const item = itemById(line.itemId);
      return item ? { line, item } : null;
    })
    .filter((entry): entry is { line: CartLine; item: ClothingItem } => entry !== null);
}

export function cartTotal(cart: CartLine[] = loadCart()): number {
  return cartItems(cart).reduce(
    (sum, { line, item }) => sum + item.price * line.quantity,
    0
  );
}

export function loadOrders(): PlacedOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlacedOrder[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function placeOrder(name: string, email: string): PlacedOrder | null {
  const cart = loadCart();
  if (cart.length === 0) return null;
  const order: PlacedOrder = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `order-${Date.now()}`,
    name: name.trim() || "Shopper",
    email: email.trim(),
    items: cart,
    total: cartTotal(cart),
    createdAt: new Date().toISOString(),
  };
  const orders = [order, ...loadOrders()].slice(0, 20);
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  window.dispatchEvent(new Event(ORDERS_EVENT));
  clearCart();
  return order;
}

function lineId(itemId: string, size: string): string {
  return `${itemId}::${size}`;
}

function persistCart(cart: CartLine[]) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  window.dispatchEvent(new Event(CART_EVENT));
}
