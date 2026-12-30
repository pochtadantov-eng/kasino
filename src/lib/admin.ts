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

/**
 * The mini app is closed to everyone but the operators unless APP_OPEN=1 is set.
 * Reopening is an environment change plus a redeploy, no code change.
 */
export function appOpenToAll(): boolean {
  return process.env.APP_OPEN?.trim() === "1";
}

export function mayUseApp(telegramId: number | null | undefined): boolean {
  return appOpenToAll() || isAdminTelegramId(telegramId);
}
