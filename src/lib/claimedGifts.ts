/** Client-side claimed rocket gifts (demo inventory until server gifts land). */

import { giftImageUrl } from "@/lib/telegramGifts";

export type ClaimedGift = {
  id: string;
  slug: string;
  name: string;
  model: string;
  nftId: number;
  imageUrl: string;
  multiplier: number;
  claimedAt: number;
};

const KEY = "kasino_claimed_gifts_v1";

const STARTERS: Omit<ClaimedGift, "id" | "claimedAt" | "imageUrl">[] = [
  { slug: "scaredcat", name: "Scared Cat", model: "Midnight", nftId: 182, multiplier: 2.7 },
  { slug: "homemadecake", name: "Homemade Cake", model: "Cherry Kiss", nftId: 88, multiplier: 1.4 },
  { slug: "lootbag", name: "Loot Bag", model: "Lucky", nftId: 64, multiplier: 1.8 },
  { slug: "nekohelmet", name: "Neko Helmet", model: "Meow", nftId: 128, multiplier: 2.1 },
];

export function loadClaimedGifts(): ClaimedGift[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ClaimedGift[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persist(list: ClaimedGift[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    /* ignore quota */
  }
}

export function saveClaimedGift(gift: ClaimedGift): ClaimedGift[] {
  const next = [gift, ...loadClaimedGifts()].slice(0, 40);
  persist(next);
  return next;
}

export function removeClaimedGift(id: string): ClaimedGift[] {
  const next = loadClaimedGifts().filter((g) => g.id !== id);
  persist(next);
  return next;
}

/** Seed a few starter gifts when inventory is empty (upgrade + inventory). */
export function ensureStarterGifts(): ClaimedGift[] {
  const existing = loadClaimedGifts();
  if (existing.length > 0) return existing;
  const now = Date.now();
  const seeded: ClaimedGift[] = STARTERS.map((s, i) => ({
    ...s,
    id: `starter_${s.slug}_${s.nftId}`,
    imageUrl: giftImageUrl(s.slug, s.nftId, "large"),
    claimedAt: now - i * 1000,
  }));
  persist(seeded);
  return seeded;
}
