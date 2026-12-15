import { CasinoApp } from "@/components/CasinoApp";
import { ensureTelegramBotWired } from "@/lib/telegram-ensure";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Server-side only: register webhook / menu when secrets exist (not a public API).
  try {
    await ensureTelegramBotWired(false);
  } catch {
    // Build or missing secrets — ignore.
  }
  return <CasinoApp />;
}
