/** Stars ↔ TON conversion using live TON/USD and a Stars USD reference. */

export type StarsTonRate = {
  tonUsd: number;
  starsUsd: number;
  /** How many Stars equal 1 TON */
  starsPerTon: number;
  /** How many TON equal 1 Star */
  tonPerStar: number;
  source: string;
  updatedAt: number;
};

/** Fragment / market reference for 1 Star in USD (override with STARS_USD_RATE). */
const DEFAULT_STARS_USD = 0.015;

let cache: { at: number; rate: StarsTonRate } | null = null;

export async function getStarsTonRate(): Promise<StarsTonRate> {
  const now = Date.now();
  if (cache && now - cache.at < 60_000) return cache.rate;

  const starsUsd = Number(process.env.STARS_USD_RATE) || DEFAULT_STARS_USD;
  let tonUsd = 1.5;
  let source = "fallback";

  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd",
      { signal: AbortSignal.timeout(4000), cache: "no-store" },
    );
    if (res.ok) {
      const data = (await res.json()) as { "the-open-network"?: { usd?: number } };
      const price = data["the-open-network"]?.usd;
      if (typeof price === "number" && price > 0) {
        tonUsd = price;
        source = "coingecko+stars_usd_ref";
      }
    }
  } catch {
    source = "fallback";
  }

  const starsPerTon = tonUsd / starsUsd;
  const rate: StarsTonRate = {
    tonUsd,
    starsUsd,
    starsPerTon,
    tonPerStar: 1 / starsPerTon,
    source,
    updatedAt: now,
  };
  cache = { at: now, rate };
  return rate;
}

export function starsFromTon(ton: number, rate: StarsTonRate) {
  return ton * rate.starsPerTon;
}

export function tonFromStars(stars: number, rate: StarsTonRate) {
  return stars * rate.tonPerStar;
}
