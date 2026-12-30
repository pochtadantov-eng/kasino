import { requirePlayer } from "@/lib/auth";
import { listGifts } from "@/lib/giftInventory";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const gifts = await listGifts(auth.player.id);
  return Response.json({ gifts }, { headers: { "cache-control": "private, no-store" } });
}
