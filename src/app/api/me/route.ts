import { requirePlayer } from "@/lib/auth";
import { starsPaymentsEnabled } from "@/lib/telegram";
import { tonDepositsEnabled, tonReceiveAddress } from "@/lib/ton";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  const live = starsPaymentsEnabled();
  const tonOk = tonDepositsEnabled();
  return Response.json(
    {
      player: auth.player,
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
