import type { ClothingItem } from "@/lib/shop/catalog";
import { adjustColor } from "@/lib/shop/color";

export function FrontAccessories({ item }: { item: ClothingItem | null }) {
  if (!item) return null;
  if (item.kind === "glasses") return <Glasses item={item} />;
  if (item.kind === "watch") return <Watch item={item} x={27} y={208} />;
  if (item.kind === "chain") return <Chain item={item} />;
  if (item.kind === "bag") return <Bag item={item} />;
  return null;
}

export function SideAccessories({ item }: { item: ClothingItem | null }) {
  if (!item) return null;
  if (item.kind === "glasses") {
    return (
      <g>
        <ellipse cx="118" cy="58" rx="8" ry="6" fill={item.accent} fillOpacity="0.35" stroke={item.color} strokeWidth="1.8" />
        <path d="M110 56 H104" stroke={item.color} strokeWidth="1.6" strokeLinecap="round" />
      </g>
    );
  }
  if (item.kind === "watch") {
    return <Watch item={item} x={82} y={220} />;
  }
  if (item.kind === "chain") {
    return (
      <path
        d="M104 92 Q118 108 128 98"
        fill="none"
        stroke={item.color}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    );
  }
  if (item.kind === "bag") {
    return <Bag item={item} side />;
  }
  return null;
}

export function BackAccessories({ item }: { item: ClothingItem | null }) {
  if (!item) return null;
  if (item.kind === "watch") return <Watch item={item} x={150} y={214} />;
  if (item.kind === "chain") {
    return (
      <path
        d="M82 96 H118"
        fill="none"
        stroke={item.color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    );
  }
  if (item.kind === "bag") return <Bag item={item} />;
  return null;
}

function Glasses({ item }: { item: ClothingItem }) {
  const rim = item.color;
  const lens = item.accent;
  return (
    <g>
      <ellipse cx="88" cy="56" rx="11" ry="7.5" fill={lens} fillOpacity="0.38" stroke={rim} strokeWidth="2" />
      <ellipse cx="112" cy="56" rx="11" ry="7.5" fill={lens} fillOpacity="0.38" stroke={rim} strokeWidth="2" />
      <path d="M99 56 H101" stroke={rim} strokeWidth="2" strokeLinecap="round" />
      <path d="M77 54 L68 50" stroke={rim} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M123 54 L132 50" stroke={rim} strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

function Watch({
  item,
  x,
  y,
}: {
  item: ClothingItem;
  x: number;
  y: number;
}) {
  return (
    <g>
      <rect x={x} y={y} width="14" height="8" rx="2" fill={adjustColor(item.color, -20)} />
      <rect x={x + 3} y={y - 1} width="8" height="10" rx="1.5" fill={item.color} stroke={item.accent} strokeWidth="0.8" />
      <circle cx={x + 7} cy={y + 4} r="1.4" fill={item.accent} />
    </g>
  );
}

function Chain({ item }: { item: ClothingItem }) {
  return (
    <g>
      <path
        d="M78 94 Q100 118 122 94"
        fill="none"
        stroke={item.color}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="100" cy="118" r="3.2" fill={item.accent} stroke={item.color} strokeWidth="0.8" />
    </g>
  );
}

function Bag({ item, side }: { item: ClothingItem; side?: boolean }) {
  if (side) {
    return (
      <g>
        <path d="M78 168 Q88 150 108 132" fill="none" stroke={item.color} strokeWidth="2.2" />
        <path d="M128 210 L132 268 L168 264 L162 206 Z" fill={item.color} />
        <path d="M136 222 H158" stroke={item.accent} strokeWidth="2" />
      </g>
    );
  }
  return (
    <g>
      <path d="M48 150 Q28 176 22 206" fill="none" stroke={item.color} strokeWidth="2.4" />
      <path d="M18 204 L14 268 L52 272 L54 208 Z" fill={item.color} />
      <path d="M22 226 H48" stroke={item.accent} strokeWidth="2.2" />
      <path d="M20 248 H46" stroke={adjustColor(item.color, 24)} strokeWidth="1.2" opacity="0.7" />
    </g>
  );
}
