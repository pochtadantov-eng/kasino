import { CasinoApp } from "@/components/CasinoApp";
import { ensureTelegramBotWired } from "@/lib/telegram-ensure";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Never block Mini App HTML on bot wiring / DB / Telegram API — that caused
  // hosting timeouts ("The app didn't respond") inside Telegram.
  void ensureTelegramBotWired(false).catch(() => undefined);
  return <CasinoApp />;
}
