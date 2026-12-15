import { adminPinConfigured, isAdminTelegramId } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { touchLastSeen } from "@/lib/players";
import { starsPaymentsEnabled } from "@/lib/telegram";
import { tonDepositsEnabled, tonReceiveAddress } from "@/lib/ton";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  await touchLastSeen(auth.player.id).catch(() => undefined);

  const live = starsPaymentsEnabled();
  const tonOk = tonDepositsEnabled();
  return Response.json(
    {
      player: auth.player,
      isAdmin: isAdminTelegramId(auth.player.telegramId),
      // PIN unlock only for real Telegram sessions (never demo / anonymous).
      adminPinGate:
        adminPinConfigured() && !auth.demo && auth.player.telegramId != null,
      payments: {
        stars: live,
        ton: tonOk || !live,
        demoMode: !live,
        tonConnect: tonOk,
        tonAddress: tonOk ? tonReceiveAddress() : null,
      },
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
