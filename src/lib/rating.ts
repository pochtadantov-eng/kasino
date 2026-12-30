import { adminTelegramIds } from "@/lib/admin";
import { sql } from "@/lib/db";
import { fetchGiftFloors } from "@/lib/giftFloors";
import { ratingSeedEnabled, withSeed } from "@/lib/ratingSeed";
import { PRIZE_TIERS, RATING_SIZE, WINNERS_SIZE, type Rating } from "@/lib/ratingShared";

type Row = {
  id: string;
  username: string | null;
  display_name: string;
  photo_url: string | null;
  spent: string | number;
  place: string | number;
};

/**
 * Players ranked by the TON they have staked; of two with the same sum, the one
 * who got there first is higher. Guests and the operator's own accounts, whose
 * balance can be set by hand, are not in it.
 */
export async function getRating(playerId: string): Promise<Rating> {
  const real = await getRealRating(playerId);
  return ratingSeedEnabled() ? withSeed(real) : real;
}

async function getRealRating(playerId: string): Promise<Rating> {
  // the prices come from another site: ask while the database is working
  const floorsReply = fetchGiftFloors();
  const rows = await sql<Row>(
    `with totals as (
       select b.player_id, sum(b.stake) as spent, max(b.created_at) as reached
       from bets b
       join players p on p.id = b.player_id
       where b.currency = 'ton' and p.telegram_id is not null
         and not (p.telegram_id = any($1::bigint[]))
       group by b.player_id
     ), ranked as (
       select player_id, spent,
         row_number() over (order by spent desc, reached, player_id) as place
       from totals
     )
     select p.id, p.username, p.display_name, p.photo_url, r.spent, r.place
     from ranked r
     join players p on p.id = r.player_id
     where r.place <= $2 or r.player_id = $3
     order by r.place`,
    [adminTelegramIds(), RATING_SIZE, playerId],
  );
  // counted from the games themselves, over the same players as the rating
  const winners = await sql<Omit<Row, "spent" | "place"> & { won: string | number }>(
    `select p.id, p.username, p.display_name, p.photo_url, sum(b.payout) as won
     from bets b
     join players p on p.id = b.player_id
     where b.currency = 'ton' and p.telegram_id is not null
       and not (p.telegram_id = any($1::bigint[]))
     group by p.id
     having sum(b.payout) > 0
     order by won desc, max(b.created_at), p.id
     limit $2`,
    [adminTelegramIds(), WINNERS_SIZE],
  );
  const mine = rows.find((r) => r.id === playerId);
  const floors = (await floorsReply).bySlug;
  const prices = Object.fromEntries(
    PRIZE_TIERS.flatMap((t) => (t.slug && floors[t.slug] ? [[t.slug, floors[t.slug]!]] : [])),
  );
  return {
    rows: rows
      .filter((r) => Number(r.place) <= RATING_SIZE)
      .map((r) => ({
        place: Number(r.place),
        name: r.username || r.display_name,
        photoUrl: r.photo_url,
        spent: Number(r.spent),
        me: r.id === playerId,
      })),
    winners: winners.map((w) => ({
      id: w.id,
      nickname: w.username || w.display_name,
      avatarUrl: w.photo_url,
      totalWon: Number(w.won),
      me: w.id === playerId,
    })),
    me: { place: mine ? Number(mine.place) : null, spent: mine ? Number(mine.spent) : 0 },
    prices,
  };
}
