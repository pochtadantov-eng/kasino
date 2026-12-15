export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") return;
  // Fire-and-forget: awaiting Telegram/DB here delayed readiness and caused
  // intermittent 502 "The app didn't respond" on Grok Build hosting.
  void import("./lib/telegram-ensure")
    .then(({ ensureTelegramBotWired }) => ensureTelegramBotWired(false))
    .catch(() => undefined);
}
