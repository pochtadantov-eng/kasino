import { requirePlayer } from "@/lib/auth";
import { starsPaymentsEnabled } from "@/lib/telegram";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  return Response.json(
    {
      player: auth.player,
      payments: {
        stars: starsPaymentsEnabled(),
        ton: true,
        demoMode: !starsPaymentsEnabled(),
      },
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
