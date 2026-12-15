import { sql } from "./db";
import { configureTelegramBot, appPublicUrl } from "./bot";
import { botToken, webhookSecretConfigured } from "./telegram";

const cache = globalThis as unknown as {
  telegramEnsure?: Promise<{ ok: boolean; results?: unknown; reason?: string }>;
};

/** Idempotent: register webhook, menu button and commands when secrets exist. */
export async function ensureTelegramBotWired(force = false) {
  if (!botToken()) {
    return { ok: false as const, reason: "missing_bot_token" };
  }
  if (!webhookSecretConfigured()) {
    return { ok: false as const, reason: "missing_webhook_secret" };
  }
  const url = appPublicUrl().replace(/\/$/, "");
  if (!url) {
    return { ok: false as const, reason: "missing_app_url" };
  }

  if (!force) {
    try {
      const rows = await sql<{ value: string }>(
        "select value from app_kv where key = $1",
        ["telegram_wired_for"],
      );
      if (rows[0]?.value === url) {
        return { ok: true as const, skipped: true as const };
      }
    } catch {
      // DB slow/unavailable — still try Telegram wiring below.
    }
  }

  if (!force && cache.telegramEnsure) {
    return cache.telegramEnsure;
  }

  const run = (async () => {
    const results = await configureTelegramBot(url);
    const webhook = results.setWebhook as { ok?: boolean } | undefined;
    const menu = results.setChatMenuButton as { ok?: boolean } | undefined;
    if (webhook?.ok && menu?.ok) {
      await sql(
        `insert into app_kv (key, value, updated_at) values ('telegram_wired_for', $1, now())
         on conflict (key) do update set value = excluded.value, updated_at = now()`,
        [url],
      );
      return { ok: true as const, results };
    }
    return {
      ok: false as const,
      reason: "telegram_api_failed",
      results,
    };
  })();

  cache.telegramEnsure = run.finally(() => {
    cache.telegramEnsure = undefined;
  });
  return cache.telegramEnsure;
}
