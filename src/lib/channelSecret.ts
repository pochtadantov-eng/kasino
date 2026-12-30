import { timingSafeEqual } from "node:crypto";

/** The shared secret of the channel bot; empty means the endpoints stay shut. */
export function channelSecret(): string {
  return process.env.CHANNEL_BOT_SECRET?.trim() ?? "";
}

export function sameSecret(given: string | null, expected: string): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
