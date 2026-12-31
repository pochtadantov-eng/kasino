import { adminTelegramIds } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { type LiveWin } from "@/lib/telegramGifts";

/** Gifts and payouts from real players, shown alongside the demo timeline. */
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
       and (p.id = $2 or not (p.telegram_id = any($1::bigint[])))
     order by g.created_at desc
     limit 16`,
    [adminTelegramIds(), auth.player.id],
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
       and (p.id = $2 or not (p.telegram_id = any($1::bigint[])))
     order by b.created_at desc
     limit 16`,
    [adminTelegramIds(), auth.player.id],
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

  // A shared time-based demo timeline: independent of browser sessions and server restarts.
  // Local art avoids random NFT probes delaying the feed.
  const giftRotation = [
    "homemadecake", "lolpop", "gingercookie", "deskcalendar", "santahat",
    "jinglebell", "tamagadget", "nekohelmet", "moneypot", "genielamp",
    "mythmask", "lootbag", "voodoodoll", "heartlocket", "durovscap", "swisswatch",
  ];
  const tonRotation = ["1.4", "2.8", "0.7", "4.2", "1.1", "3.6", "6.5", "0.9"];
  const demoStamped: { at: number; win: LiveWin }[] = [];
  const slot = Math.floor(Date.now() / 5000);
  for (let offset = 0; offset < 16; offset += 1) {
    const tick = slot - offset;
    const ton = tick % 3 === 0;
    const slug = giftRotation[((tick % giftRotation.length) + giftRotation.length) % giftRotation.length]!;
    demoStamped.push({
      at: tick * 5000,
      win: {
        id: `demo-v2-${tick}`,
        kind: ton ? "ton" : "gift",
        player: "Demo",
        bg: "",
        tone: "color",
        title: ton ? `${tonRotation[((tick % tonRotation.length) + tonRotation.length) % tonRotation.length]} TON` : slug,
        subtitle: ton ? "Пополнение" : "Подарок",
        slug: ton ? undefined : slug,
        imageUrl: ton ? undefined : `/art/gifts/${slug}.webp`,
        demo: true,
      },
    });
  }
  stamped.sort((a, b) => b.at - a.at);
  demoStamped.sort((a, b) => b.at - a.at);

  // Keep real wins visible alongside the demo timeline instead of letting the
  // newest generated events push them out of the 16-tile window.
  const mixed: { at: number; win: LiveWin }[] = [];
  const real = stamped.slice(0, 4);
  const demo = demoStamped.slice(0, 12);
  for (let i = 0; i < Math.max(real.length, demo.length); i += 1) {
    if (real[i]) mixed.push(real[i]!);
    if (demo[i]) mixed.push(demo[i]!);
  }
  return Response.json({ wins: mixed.slice(0, 16).map((x) => x.win) }, { headers: { "cache-control": "private, no-store" } });
}
