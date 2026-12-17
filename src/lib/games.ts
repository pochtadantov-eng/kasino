import { randomInt } from "node:crypto";
import type { Currency } from "./types";

export type GameId = "slots" | "roulette" | "dice";

const SLOT_SYMBOLS = ["7", "◆", "★", "Λ", "◉", "✦"] as const;

export function playSlots(stake: number, opts?: { forceWin?: boolean }) {
  if (opts?.forceWin) {
    const symbol = SLOT_SYMBOLS[randomInt(SLOT_SYMBOLS.length)]!;
    const multiplier = symbol === "7" ? 25 : symbol === "★" ? 12 : 6;
    return {
      reels: [symbol, symbol, symbol] as string[],
      multiplier,
      payout: Number((stake * multiplier).toFixed(6)),
    };
  }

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
  opts?: { forceWin?: boolean },
) {
  const red = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

  let number: number;
  if (opts?.forceWin) {
    if (bet.type === "number") {
      number = bet.value;
    } else if (bet.type === "color") {
      const reds = [...red];
      const blacks = Array.from({ length: 36 }, (_, i) => i + 1).filter((n) => !red.has(n));
      const choose = bet.value === "red" ? reds : blacks;
      number = choose[randomInt(choose.length)]!;
    } else {
      const evens = Array.from({ length: 18 }, (_, i) => (i + 1) * 2);
      const odds = Array.from({ length: 18 }, (_, i) => i * 2 + 1);
      const choose = bet.value === "even" ? evens : odds;
      number = choose[randomInt(choose.length)]!;
    }
  } else {
    number = randomInt(0, 37); // 0..36
  }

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

export function playDice(stake: number, pick: "low" | "high", opts?: { forceWin?: boolean }) {
  let roll: number;
  if (opts?.forceWin) {
    roll = pick === "low" ? randomInt(1, 4) : randomInt(4, 7);
  } else {
    roll = randomInt(1, 7); // 1..6
  }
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
