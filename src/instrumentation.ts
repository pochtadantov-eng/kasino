export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") return;
  try {
    const { ensureTelegramBotWired } = await import("./lib/telegram-ensure");
    await ensureTelegramBotWired(false);
  } catch {
    // Secrets or DB may be unavailable during build; ignore.
  }
}
