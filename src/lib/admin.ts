/** Server-only operator checks (never import from client components). */

const BUILTIN_ADMIN_IDS = new Set(["8557314630"]);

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

export function isAdminTelegramId(telegramId: number | null | undefined): boolean {
  if (telegramId == null || !Number.isFinite(telegramId)) return false;
  const id = String(Math.trunc(telegramId));
  if (BUILTIN_ADMIN_IDS.has(id)) return true;
  return envAdminIds().has(id);
}
