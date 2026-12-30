import { sql } from "@/lib/db";
import type { LeaderboardEntry } from "@/lib/leaderboardShared";

type Row = {
  id: string;
  nickname: string;
  avatar_url: string | null;
  total_won: string | number;
  updated_at: string | Date;
};

const toEntry = (r: Row): LeaderboardEntry => ({
  id: r.id,
  nickname: r.nickname,
  avatarUrl: r.avatar_url,
  totalWon: Number(r.total_won),
  updatedAt: new Date(r.updated_at).toISOString(),
});

export async function listLeaderboard(limit: number): Promise<LeaderboardEntry[]> {
  const rows = await sql<Row>(
    `select id, nickname, avatar_url, total_won, updated_at
     from leaderboard
     order by total_won desc, updated_at, id
     limit $1`,
    [limit],
  );
  return rows.map(toEntry);
}

export async function upsertLeaderboard(
  entry: Pick<LeaderboardEntry, "id" | "nickname" | "avatarUrl" | "totalWon">,
): Promise<LeaderboardEntry> {
  const rows = await sql<Row>(
    `insert into leaderboard (id, nickname, avatar_url, total_won, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (id) do update
       set nickname = excluded.nickname,
           avatar_url = excluded.avatar_url,
           total_won = excluded.total_won,
           updated_at = now()
     returning id, nickname, avatar_url, total_won, updated_at`,
    [entry.id, entry.nickname, entry.avatarUrl, entry.totalWon],
  );
  return toEntry(rows[0]!);
}
