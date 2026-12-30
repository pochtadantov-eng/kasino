/** How many places the rating has; below it there are no prizes. */
export const RATING_SIZE = 100;

export type PrizeTier = {
  from: number;
  to: number;
  name: string;
  /** A gift of this collection, or else `ton`. */
  slug?: string;
  ton?: number;
};

export const PRIZE_TIERS: PrizeTier[] = [
  { from: 1, to: 1, name: "Resistance Dog", slug: "resistancedog" },
  { from: 2, to: 2, name: "Loot Bag", slug: "lootbag" },
  { from: 3, to: 3, name: "Ion Gem", slug: "iongem" },
  { from: 4, to: 10, name: "Voodoo Doll", slug: "voodoodoll" },
  { from: 11, to: 25, name: "Ionic Dryer", slug: "ionicdryer" },
  { from: 26, to: 50, name: "Fresh Socks", slug: "freshsocks" },
  { from: 51, to: RATING_SIZE, name: "3 TON", ton: 3 },
];

export function prizeFor(place: number): PrizeTier | null {
  return PRIZE_TIERS.find((t) => place >= t.from && place <= t.to) ?? null;
}

export type RatingRow = {
  place: number;
  name: string;
  photoUrl: string | null;
  /** TON spent. */
  spent: number;
  me: boolean;
};

export type Winner = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  /** TON won over all games. */
  totalWon: number;
  me: boolean;
};

export const WINNERS_SIZE = 10;

export type Rating = {
  rows: RatingRow[];
  winners: Winner[];
  /** The asking player, also when below the last place; null place: nothing spent. */
  me: { place: number | null; spent: number };
  /** Current floor in TON of each prize gift, by slug; absent when unknown. */
  prices: Record<string, number>;
};

/**
 * The weekly draw ends every Monday at 00:00 UTC. Assumed, not read from anywhere:
 * change DRAW_END_WEEKDAY / DRAW_END_HOUR_UTC if the real schedule differs.
 */
export const DRAW_END_WEEKDAY = 1; // 0 = Sunday, 1 = Monday
export const DRAW_END_HOUR_UTC = 0;

/** The next draw end strictly after `now` (milliseconds since the epoch). */
export function nextDrawEnd(now: number): number {
  const d = new Date(now);
  const base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), DRAW_END_HOUR_UTC);
  const ahead = (DRAW_END_WEEKDAY - d.getUTCDay() + 7) % 7;
  let end = base + ahead * 86_400_000;
  if (end <= now) end += 7 * 86_400_000;
  return end;
}

export function formatCountdown(ms: number): { days: number; clock: string } {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(Math.floor((total % 86_400) / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return { days, clock };
}
