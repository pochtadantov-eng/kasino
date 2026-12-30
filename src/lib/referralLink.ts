import { telegramApi } from "@/lib/telegram";

type BotInfo = { username: string; mainApp: boolean; webhook: boolean };

const CACHE_MS = 5 * 60 * 1000;
const store = globalThis as unknown as { botInfo?: { at: number; info: BotInfo } };

async function botInfo(): Promise<BotInfo | null> {
  if (store.botInfo && Date.now() - store.botInfo.at < CACHE_MS) return store.botInfo.info;
  const [me, hook] = await Promise.all([
    telegramApi<{ username?: string; has_main_web_app?: boolean }>("getMe", {}).catch(() => null),
    telegramApi<{ url?: string }>("getWebhookInfo", {}).catch(() => null),
  ]);
  if (!me?.ok || !me.result.username) return store.botInfo?.info ?? null;
  const info: BotInfo = {
    username: me.result.username,
    mainApp: me.result.has_main_web_app === true,
    webhook: Boolean(hook?.ok && hook.result.url?.endsWith("/api/telegram/webhook")),
  };
  store.botInfo = { at: Date.now(), info };
  return info;
}

/**
 * A bot with a Main Mini App opens the app straight from the link; otherwise
 * the link starts the bot, which has to be receiving messages to see the code.
 */
export async function referralLink(code: string): Promise<string | null> {
  const info = await botInfo();
  if (!info) return null;
  const param = info.mainApp ? "startapp" : "start";
  return `https://t.me/${info.username}?${param}=ref_${code}`;
}

/** False when a link would open but nobody would be counted. */
export async function referralLinksCounted(): Promise<boolean> {
  const info = await botInfo();
  return Boolean(info && (info.mainApp || info.webhook));
}
