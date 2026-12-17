import { requirePlayer } from "@/lib/auth";
import { ensureStarterGifts, listGifts } from "@/lib/giftInventory";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  await ensureStarterGifts(auth.player.id);
  const gifts = await listGifts(auth.player.id);
  return Response.json({ gifts }, { headers: { "cache-control": "private, no-store" } });
}
