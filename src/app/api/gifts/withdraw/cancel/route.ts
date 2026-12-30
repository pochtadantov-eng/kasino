import { adminTelegramIds } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { telegramApi } from "@/lib/telegram";
import { cancelWithdrawal, toPlayerDto } from "@/lib/withdrawals";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`gift-withdraw-cancel:${auth.player.id}`, 10, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id || id.length > 80) return Response.json({ error: "bad_request" }, { status: 400 });

  const cancelled = await cancelWithdrawal(auth.player.id, id);
  if (!cancelled) return Response.json({ error: "cannot_cancel" }, { status: 409 });

  // the operator was told to send this gift, so must hear that it is off
  const who = cancelled.username ? `@${cancelled.username}` : cancelled.displayName;
  const text = `Игрок отменил вывод, не отправляйте\n${cancelled.name} #${cancelled.nftId}\nИгрок: ${who} (id ${cancelled.telegramId})`;
  await Promise.allSettled(
    adminTelegramIds().map((chat_id) => telegramApi("sendMessage", { chat_id, text })),
  );
  return Response.json({ withdrawal: toPlayerDto(cancelled) });
}
