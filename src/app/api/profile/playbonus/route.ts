import { requirePlayer } from "@/lib/auth";
import { claimPlaybonus, rewardsOpen } from "@/lib/rewards";
import { getPlayer, toSessionPlayer } from "@/lib/players";

export async function POST() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!rewardsOpen()) return Response.json({ error: "unavailable" }, { status: 403 });
  const result = await claimPlaybonus(auth.player.id);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.error === "busy" ? 409 : 400 });
  const player = await getPlayer(auth.player.id);
  return Response.json({ amount: result.amount, player: player ? toSessionPlayer(player, auth.demo) : null });
}
