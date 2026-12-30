import { adminTelegramIds } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { giftImageUrl, type LiveWin } from "@/lib/telegramGifts";

/** Gifts real players actually won in cases and upgrades. Operators and guests are left out. */
export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const rows = await sql<{
    id: string;
    slug: string;
    name: string;
    model: string;
    nft_id: number;
    created_at: string;
  }>(
    `select g.id, g.slug, g.name, g.model, g.nft_id, g.created_at
     from player_gifts g join players p on p.id = g.player_id
     where g.source in ('case', 'upgrade')
       and p.telegram_id is not null
       and not (p.telegram_id = any($1::bigint[]))
     order by g.created_at desc
     limit 16`,
    [adminTelegramIds()],
  );

  const wins: LiveWin[] = rows.map((r) => ({
    id: r.id,
    kind: "gift",
    player: "",
    bg: "",
    tone: "color",
    title: r.model,
    subtitle: r.name,
    nft: true,
    nftId: r.nft_id,
    imageUrl: giftImageUrl(r.slug, r.nft_id, "large"),
    thumbUrl: giftImageUrl(r.slug, r.nft_id, "medium"),
  }));
  return Response.json({ wins }, { headers: { "cache-control": "private, no-store" } });
}
