/** Collection floor prices from Portals (TON). Cached in-process. */

const PORTALS_FLOORS_URL = "https://portal-market.com/api/collections/floors";
const CACHE_MS = 5 * 60 * 1000;

type FloorsCache = {
  at: number;
  bySlug: Record<string, number>;
  source: "portals";
};

const store = globalThis as unknown as { giftFloorsCache?: FloorsCache };

function parseFloorMap(raw: unknown): Record<string, number> {
  const root =
    raw && typeof raw === "object" && "floorPrices" in raw
      ? (raw as { floorPrices: unknown }).floorPrices
      : raw;
  if (!root || typeof root !== "object") return {};
  const out: Record<string, number> = {};
  for (const [slug, value] of Object.entries(root as Record<string, unknown>)) {
    const n = typeof value === "number" ? value : Number(String(value));
    if (Number.isFinite(n) && n > 0) out[slug.toLowerCase()] = Math.round(n * 100) / 100;
  }
  return out;
}

export async function fetchGiftFloors(): Promise<FloorsCache> {
  const cached = store.giftFloorsCache;
  if (cached && Date.now() - cached.at < CACHE_MS) return cached;

  const res = await fetch(PORTALS_FLOORS_URL, {
    headers: { accept: "application/json" },
    // Fresh enough via in-process CACHE_MS; avoid Next data-cache surprises in prod.
    cache: "no-store",
  }).catch(() => null);

  if (!res?.ok) {
    if (cached) return cached;
    return { at: Date.now(), bySlug: {}, source: "portals" };
  }

  const json = (await res.json().catch(() => null)) as unknown;
  const bySlug = parseFloorMap(json);
  const next: FloorsCache = { at: Date.now(), bySlug, source: "portals" };
  store.giftFloorsCache = next;
  return next;
}

export async function floorTonForSlug(slug: string): Promise<number | null> {
  const floors = await fetchGiftFloors();
  const n = floors.bySlug[slug.toLowerCase()];
  return typeof n === "number" && n > 0 ? n : null;
}
