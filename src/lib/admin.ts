/** Server-only operator checks (never import from client components). */

function envAdminIds(): Set<string> {
  const raw = process.env.ADMIN_TELEGRAM_IDS?.trim() || process.env.ADMIN_TELEGRAM_ID?.trim() || "";
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

/** Who hears about things that need a human, such as a withdrawal request. */
export function adminTelegramIds(): number[] {
  return [...envAdminIds()].map(Number).filter(Number.isSafeInteger);
}

export function isAdminTelegramId(telegramId: number | null | undefined): boolean {
  if (telegramId == null || !Number.isFinite(telegramId)) return false;
  return envAdminIds().has(String(Math.trunc(telegramId)));
}

/** Operator = Telegram ID allowlist only (no shared PIN). */
export function isOperator(opts: {
  telegramId: number | null | undefined;
  demo?: boolean;
}): boolean {
  if (opts.demo) return false;
  return isAdminTelegramId(opts.telegramId);
}

