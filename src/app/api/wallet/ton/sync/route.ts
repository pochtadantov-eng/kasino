import { requirePlayer } from "@/lib/auth";
import { getPlayer, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";
import { tonDepositsEnabled } from "@/lib/ton";
import { settleTonDeposits } from "@/lib/tonDeposits";

/** Picks up deposits that confirmed after the player left the payment screen. */
export async function POST() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (!tonDepositsEnabled()) return Response.json({ credited: 0 });

  const limited = rateLimit(`ton-sync:${auth.player.id}`, 20, 60 * 1000);
  if (!limited.ok) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }

  const { credited } = await settleTonDeposits(auth.player.id);
  if (!credited) return Response.json({ credited: 0 });

  const player = await getPlayer(auth.player.id);
  return Response.json({ credited, player: toSessionPlayer(player!, auth.demo) });
}
