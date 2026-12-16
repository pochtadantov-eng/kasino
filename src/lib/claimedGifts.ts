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
const SEEDED_KEY = "kasino_gifts_seeded_v1";
const BURNED_KEY = "kasino_gifts_burned_v1";

const STARTERS: Omit<ClaimedGift, "id" | "claimedAt" | "imageUrl">[] = [
  { slug: "scaredcat", name: "Scared Cat", model: "Midnight", nftId: 182, multiplier: 2.7 },
  { slug: "homemadecake", name: "Homemade Cake", model: "Cherry Kiss", nftId: 88, multiplier: 1.4 },
  { slug: "lootbag", name: "Loot Bag", model: "Lucky", nftId: 64, multiplier: 1.8 },
  { slug: "nekohelmet", name: "Neko Helmet", model: "Meow", nftId: 128, multiplier: 2.1 },
];

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota */
  }
}

export function loadClaimedGifts(): ClaimedGift[] {
  const parsed = readJson<ClaimedGift[]>(KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

function persist(list: ClaimedGift[]) {
  writeJson(KEY, list.slice(0, 40));
}

function loadBurnedIds(): Set<string> {
  const arr = readJson<string[]>(BURNED_KEY, []);
  return new Set(Array.isArray(arr) ? arr : []);
}

function markBurned(id: string) {
  const next = loadBurnedIds();
  next.add(id);
  writeJson(BURNED_KEY, [...next]);
}

function startersAlreadySeeded(): boolean {
  return readJson<string | boolean | null>(SEEDED_KEY, null) != null;
}

function markStartersSeeded() {
  writeJson(SEEDED_KEY, "1");
}

export function saveClaimedGift(gift: ClaimedGift): ClaimedGift[] {
  // Never revive a burned gift id
  if (loadBurnedIds().has(gift.id)) {
    return loadClaimedGifts();
  }
  const next = [gift, ...loadClaimedGifts().filter((g) => g.id !== gift.id)].slice(0, 40);
  persist(next);
  return next;
}

export function removeClaimedGift(id: string): ClaimedGift[] {
  markBurned(id);
  const next = loadClaimedGifts().filter((g) => g.id !== id);
  persist(next);
  return next;
}

/**
 * Seed starter gifts once. After the player loses/sells them they stay gone —
 * empty inventory is not re-filled.
 */
export function ensureStarterGifts(): ClaimedGift[] {
  const existing = loadClaimedGifts();
  if (existing.length > 0) {
    markStartersSeeded();
    return existing;
  }
  if (startersAlreadySeeded()) return existing;

  const burned = loadBurnedIds();
  const now = Date.now();
  const seeded: ClaimedGift[] = STARTERS.map((s, i) => ({
    ...s,
    id: `starter_${s.slug}_${s.nftId}`,
    imageUrl: giftImageUrl(s.slug, s.nftId, "large"),
    claimedAt: now - i * 1000,
  })).filter((g) => !burned.has(g.id));

  markStartersSeeded();
  if (seeded.length) persist(seeded);
  return seeded;
}
