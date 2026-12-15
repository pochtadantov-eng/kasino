import { createDemoPlayer, toSessionPlayer } from "@/lib/players";
import { writeSession } from "@/lib/session";

export async function POST() {
  const player = await createDemoPlayer("Гость");
  await writeSession({ playerId: player.id, demo: true });
  return Response.json(
    { player: toSessionPlayer(player, true) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
