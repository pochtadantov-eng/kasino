import { createHmac, timingSafeEqual } from "node:crypto";

export type TelegramWebAppUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
};

export function botToken(): string {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
}

export function starsPaymentsEnabled(): boolean {
  return botToken() !== "";
}

/** Free demo accounts / balance credits — local development only. */
export function demoBillingAllowed(): boolean {
  return !starsPaymentsEnabled() && process.env.NODE_ENV !== "production";
}

/** Validate Telegram Mini App initData (Bot API). */
export function validateInitData(initData: string): {
  ok: true;
  user: TelegramWebAppUser;
  authDate: number;
  /** What followed `startapp=` in the link that opened the app. */
  startParam: string | null;
} | { ok: false; reason: string } {
  const token = botToken();
  if (!token) {
    return { ok: false, reason: "bot_token_missing" };
  }
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "missing_hash" };
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(token).digest();
  const calculated = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const a = Buffer.from(calculated, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "bad_signature" };
  }

  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Math.floor(Date.now() / 1000) - authDate > 60 * 60 * 24) {
    return { ok: false, reason: "expired" };
  }

  const userRaw = params.get("user");
  if (!userRaw) return { ok: false, reason: "missing_user" };
  try {
    const user = JSON.parse(userRaw) as TelegramWebAppUser;
    if (!user?.id) return { ok: false, reason: "invalid_user" };
    return { ok: true, user, authDate, startParam: params.get("start_param") };
  } catch {
    return { ok: false, reason: "invalid_user" };
  }
}

export async function telegramApi<T = unknown>(
  method: string,
  body: Record<string, unknown>,
): Promise<{ ok: true; result: T } | { ok: false; description: string }> {
  const token = botToken();
  if (!token) return { ok: false, description: "TELEGRAM_BOT_TOKEN is not set" };
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(4000),
  });
  const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!data.ok) {
    return { ok: false, description: data.description || "telegram_api_error" };
  }
  return { ok: true, result: data.result as T };
}

export function webhookSecretConfigured(): boolean {
  return (process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? "") !== "";
}

/** Reject the webhook unless TELEGRAM_WEBHOOK_SECRET is set and matches. */
export function verifyTelegramWebhookSecret(header: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expected) return false;
  if (!header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
