import { randomInt } from "node:crypto";
import type { Currency } from "./types";

export type GameId = "slots" | "roulette" | "dice";

const SLOT_SYMBOLS = ["7", "◆", "★", "Λ", "◉", "✦"] as const;

export function playSlots(stake: number) {
  const reels = [
    SLOT_SYMBOLS[randomInt(SLOT_SYMBOLS.length)],
    SLOT_SYMBOLS[randomInt(SLOT_SYMBOLS.length)],
    SLOT_SYMBOLS[randomInt(SLOT_SYMBOLS.length)],
  ] as const;

  let multiplier = 0;
  if (reels[0] === reels[1] && reels[1] === reels[2]) {
    multiplier = reels[0] === "7" ? 25 : reels[0] === "★" ? 12 : 6;
  } else if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
    multiplier = 1.5;
  }

  return {
    reels: [...reels],
    multiplier,
    payout: Number((stake * multiplier).toFixed(6)),
  };
}

export function playRoulette(
  stake: number,
  bet:
    | { type: "color"; value: "red" | "black" }
    | { type: "parity"; value: "even" | "odd" }
    | { type: "number"; value: number },
) {
  const number = randomInt(0, 37); // 0..36
  const red = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const color = number === 0 ? "green" : red.has(number) ? "red" : "black";
  const parity = number === 0 ? "zero" : number % 2 === 0 ? "even" : "odd";

  let multiplier = 0;
  if (bet.type === "number" && bet.value === number) multiplier = 35;
  if (bet.type === "color" && color === bet.value) multiplier = 2;
  if (bet.type === "parity" && parity === bet.value) multiplier = 2;

  return {
    number,
    color,
    parity,
    bet,
    multiplier,
    payout: Number((stake * multiplier).toFixed(6)),
  };
}

export function playDice(stake: number, pick: "low" | "high") {
  const roll = randomInt(1, 7); // 1..6
  const won = (pick === "low" && roll <= 3) || (pick === "high" && roll >= 4);
  const multiplier = won ? 1.92 : 0;
  return {
    roll,
    pick,
    multiplier,
    payout: Number((stake * multiplier).toFixed(6)),
  };
}

export function parseCurrency(value: unknown): Currency | null {
  return value === "stars" || value === "ton" ? value : null;
}

export function parseStake(value: unknown, currency: Currency): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (currency === "stars") {
    if (n < 1 || n > 500 || !Number.isInteger(n)) return null;
  } else if (n < 0.01 || n > 50) {
    return null;
  }
  return n;
}
