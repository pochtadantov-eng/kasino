import { requirePlayer } from "@/lib/auth";
import { buildCaseTable, CASES } from "@/lib/cases";
import { fetchGiftFloors } from "@/lib/giftFloors";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const floors = await fetchGiftFloors();
  const cases = CASES.map((def) => {
    const table = buildCaseTable(def, floors.bySlug);
    return {
      ...def,
      rtp: table.rtp,
      winChance: table.winChance,
      giftChance: table.giftChance,
      prizes: table.prizes,
    };
  });
  return Response.json({ cases });
}
