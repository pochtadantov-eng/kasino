/** Intentionally empty: bot wiring must not run at process boot on hosted Mini Apps. */
export async function register() {
  // no-op — webhook /api/telegram/setup handles Telegram registration instead
}
