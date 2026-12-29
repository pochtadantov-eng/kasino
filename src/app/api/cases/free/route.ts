import { requirePlayer } from "@/lib/auth";
import { freeCaseWaitMs } from "@/lib/freeCase";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  return Response.json({ waitMs: await freeCaseWaitMs(auth.player.id) });
}
