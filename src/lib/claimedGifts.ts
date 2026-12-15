/** Client-side claimed rocket gifts (demo inventory until server gifts land). */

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

export function saveClaimedGift(gift: ClaimedGift): ClaimedGift[] {
  const next = [gift, ...loadClaimedGifts()].slice(0, 40);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
  return next;
}

export function removeClaimedGift(id: string): ClaimedGift[] {
  const next = loadClaimedGifts().filter((g) => g.id !== id);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
  return next;
}
