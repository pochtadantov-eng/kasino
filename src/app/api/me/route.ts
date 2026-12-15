import { requirePlayer } from "@/lib/auth";
import { starsPaymentsEnabled } from "@/lib/telegram";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  const live = starsPaymentsEnabled();
  return Response.json(
    {
      player: auth.player,
      payments: {
        stars: live,
        // TON deposits only in demo mode until TON Connect settlement exists.
        ton: !live,
        demoMode: !live,
      },
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
