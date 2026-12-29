import { requirePlayer } from "@/lib/auth";
import { buildCaseTable, CASES, FREE_CASE } from "@/lib/cases";
import { freeCaseWaitMs } from "@/lib/freeCase";
import { fetchGiftFloors } from "@/lib/giftFloors";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const floors = await fetchGiftFloors();
  const cases = [FREE_CASE, ...CASES].map((def) => {
    const table = buildCaseTable(def, floors.bySlug);
    return {
      ...def,
      rtp: table.rtp,
      winChance: table.winChance,
      giftChance: table.giftChance,
      prizes: table.prizes,
    };
  });
  return Response.json({ cases, freeWaitMs: await freeCaseWaitMs(auth.player.id) });
}
