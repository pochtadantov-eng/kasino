import { adminTelegramIds } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { type LiveWin } from "@/lib/telegramGifts";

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
    slug: r.slug,
    imageUrl: `/api/gift-image?slug=${r.slug}&id=${r.nft_id}&q=large`,
    thumbUrl: `/api/gift-image?slug=${r.slug}&id=${r.nft_id}&q=medium`,
  }));

  // Real TON and Stars payouts that came out ahead of the stake.
  const bets = await sql<{ id: string; currency: "ton" | "stars"; payout: string; created_at: string }>(
    `select b.id, b.currency, b.payout, b.created_at
     from bets b join players p on p.id = b.player_id
     where b.payout > b.stake
       and ((b.currency = 'ton' and b.payout >= 1) or (b.currency = 'stars' and b.payout >= 100))
       and p.telegram_id is not null
       and not (p.telegram_id = any($1::bigint[]))
     order by b.created_at desc
     limit 16`,
    [adminTelegramIds()],
  );
  const stamped: { at: number; win: LiveWin }[] = rows.map((r, i) => ({ at: Date.parse(r.created_at), win: wins[i]! }));
  for (const b of bets) {
    const amount = Number(b.payout);
    stamped.push({
      at: Date.parse(b.created_at),
      win: {
        id: `bet${b.id}`,
        kind: b.currency,
        player: "",
        bg: "",
        tone: "color",
        title: `${Math.round(amount * 100) / 100} ${b.currency === "ton" ? "TON" : "★"}`,
      },
    });
  }
  stamped.sort((a, b) => b.at - a.at);
  return Response.json({ wins: stamped.slice(0, 16).map((x) => x.win) }, { headers: { "cache-control": "private, no-store" } });
}
