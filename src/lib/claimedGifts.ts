/** Local cache of the server gift inventory (ownership lives in /api/gifts/*). */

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
const BURNED_KEY = "kasino_gifts_burned_v1";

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
  writeJson(KEY, list.slice(0, 200));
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

export function saveClaimedGift(gift: ClaimedGift): ClaimedGift[] {
  // Never revive a burned gift id
  if (loadBurnedIds().has(gift.id)) {
    return loadClaimedGifts();
  }
  const next = [gift, ...loadClaimedGifts().filter((g) => g.id !== gift.id)].slice(0, 200);
  persist(next);
  return next;
}

/** Replace the local cache with the server inventory (source of truth). */
export async function syncClaimedGiftsFromServer(): Promise<ClaimedGift[] | null> {
  try {
    const res = await fetch("/api/gifts/inventory", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { gifts?: ClaimedGift[] };
    if (!Array.isArray(data.gifts)) return null;
    const list = data.gifts.map((g) => ({
      id: g.id,
      slug: g.slug,
      name: g.name,
      model: g.model,
      nftId: g.nftId,
      imageUrl: g.imageUrl,
      multiplier: g.multiplier,
      claimedAt: g.claimedAt,
    }));
    persist(list);
    return list;
  } catch {
    return null;
  }
}

export function removeClaimedGift(id: string): ClaimedGift[] {
  markBurned(id);
  const next = loadClaimedGifts().filter((g) => g.id !== id);
  persist(next);
  return next;
}
