import { adminTelegramIds, isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { getOwnedGift } from "@/lib/giftInventory";
import { rateLimit } from "@/lib/rate-limit";
import { telegramApi } from "@/lib/telegram";
import { formatWait, type AdminWithdrawal } from "@/lib/withdrawTime";
import { listPlayerWithdrawals, requestWithdrawal, toPlayerDto } from "@/lib/withdrawals";

/** The request is already saved, so a failed message must not fail it. */
async function tellAdmins(w: AdminWithdrawal) {
  const who = w.username ? `@${w.username}` : w.displayName;
  const text =
    `Заявка на вывод подарка\n${w.name} #${w.nftId}\n` +
    `Игрок: ${who} (id ${w.telegramId})\nСрок: ${formatWait(w.waitMinutes)}`;
  await Promise.allSettled(
    adminTelegramIds().map((chat_id) => telegramApi("sendMessage", { chat_id, text })),
  );
}

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const withdrawals = await listPlayerWithdrawals(auth.player.id);
  return Response.json({ withdrawals }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`gift-withdraw:${auth.player.id}`, 10, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { giftId?: string } | null;
  const giftId = typeof body?.giftId === "string" ? body.giftId.trim() : "";
  if (!giftId || giftId.length > 160) {
    return Response.json({ error: "bad_gift" }, { status: 400 });
  }

  // a gift can only be sent to a real Telegram account
  if (auth.demo || auth.player.telegramId == null) {
    return Response.json({ error: "telegram_required" }, { status: 403 });
  }

  const owned = await getOwnedGift(auth.player.id, giftId);
  if (!owned) return Response.json({ error: "gift_not_found" }, { status: 404 });

  // free starter gifts are bound, the same rule as for selling them
  const operator = isOperator({ telegramId: auth.player.telegramId, demo: auth.demo });
  if (!owned.sellable && !operator) {
    return Response.json({ error: "not_withdrawable" }, { status: 403 });
  }

  const filed = await requestWithdrawal(auth.player.id, giftId);
  if (!filed) return Response.json({ error: "gift_not_found" }, { status: 404 });

  await tellAdmins(filed);
  return Response.json({ withdrawal: toPlayerDto(filed) });
}
