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

export function isAdminTelegramId(telegramId: number | null | undefined): boolean {
  if (telegramId == null || !Number.isFinite(telegramId)) return false;
  return envAdminIds().has(String(Math.trunc(telegramId)));
}

export function adminPinConfigured(): boolean {
  return Boolean(process.env.ADMIN_PIN?.trim());
}

export function isValidAdminPin(pin: string | null | undefined): boolean {
  const expected = process.env.ADMIN_PIN?.trim();
  if (!expected || typeof pin !== "string") return false;
  return pin.trim() === expected;
}

/** Telegram ID allowlist, or a matching ADMIN_PIN (header / body). */
export function isOperator(
  telegramId: number | null | undefined,
  pin?: string | null,
): boolean {
  if (isAdminTelegramId(telegramId)) return true;
  return isValidAdminPin(pin);
}

export function adminPinFromRequest(request: Request, bodyPin?: string | null): string | null {
  const header = request.headers.get("x-admin-pin");
  if (header?.trim()) return header.trim();
  if (typeof bodyPin === "string" && bodyPin.trim()) return bodyPin.trim();
  return null;
}
