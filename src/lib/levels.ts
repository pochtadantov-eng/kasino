/** Profile levels by total TON deposited. Shared by the server and the screens. */

export type Level = {
  index: number;
  name: string;
  /** Deposited TON at which the level starts. */
  from: number;
  /** Deposited TON at which the next level starts; null for the last one. */
  to: number | null;
  /** Extra tickets on top of the deposit tickets, in percent. */
  ticketBonus: number;
  /** Takes part in the VIP draws. */
  vip: boolean;
  color: string;
};

export const LEVELS: Level[] = [
  { index: 0, name: "Бронза", from: 0, to: 100, ticketBonus: 0, vip: false, color: "#cd7f32" },
  { index: 1, name: "Серебро", from: 100, to: 1000, ticketBonus: 5, vip: false, color: "#c9d1de" },
  { index: 2, name: "Золото", from: 1000, to: 5000, ticketBonus: 10, vip: true, color: "#ffc93c" },
  { index: 3, name: "Алмаз-Сапфир", from: 5000, to: 20_000, ticketBonus: 15, vip: true, color: "#4cc9ff" },
  { index: 4, name: "Изумруд-Рубин", from: 20_000, to: 50_000, ticketBonus: 20, vip: true, color: "#3ddc97" },
  { index: 5, name: "Магма-Незерит", from: 50_000, to: 100_000, ticketBonus: 25, vip: true, color: "#ff6a3d" },
  { index: 6, name: "Бог", from: 100_000, to: null, ticketBonus: 30, vip: true, color: "#c084fc" },
];

/** The VIP draws open at this level (Gold). */
export const VIP_MIN_LEVEL = 2;

export function levelFor(deposited: number): Level {
  const value = Number.isFinite(deposited) && deposited > 0 ? deposited : 0;
  let found = LEVELS[0]!;
  for (const level of LEVELS) if (value >= level.from) found = level;
  return found;
}

/** 0..1 inside the current level; 1 at the last one. */
export function levelProgress(deposited: number): number {
  const level = levelFor(deposited);
  if (level.to === null) return 1;
  return Math.max(0, Math.min(1, (deposited - level.from) / (level.to - level.from)));
}

/** Tickets for each full DEPOSIT_STEP_TON deposited. */
export const TICKETS_PER_STEP = 200;
export const DEPOSIT_STEP_TON = 10;

export function depositBlocks(deposited: number): number {
  return Number.isFinite(deposited) && deposited > 0 ? Math.floor(deposited / DEPOSIT_STEP_TON) : 0;
}

export function ticketsForBlock(level: Level): number {
  return Math.round(TICKETS_PER_STEP * (1 + level.ticketBonus / 100));
}
