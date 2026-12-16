import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

type BetRow = {
  id: string;
  currency: "stars" | "ton";
  payout: string | number;
  game: string;
  display_name: string;
  created_at: string;
};

function maskName(raw: string): string {
  const name = (raw || "Игрок").trim() || "Игрок";
  if (name.length <= 2) return `${name[0] ?? "И"}·`;
  return `${name.slice(0, 1)}···${name.slice(-1)}`;
}

export async function GET() {
  const limited = rateLimit("live-wins", 180, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  try {
    const rows = await sql<BetRow>(
      `select b.id::text as id,
              b.currency,
              b.payout,
              b.game,
              p.display_name,
              b.created_at
       from bets b
       join players p on p.id = b.player_id
       where b.payout > 0
       order by b.created_at desc
       limit 24`,
    );

    const wins = rows.map((row) => {
      const payout = typeof row.payout === "number" ? row.payout : Number(row.payout);
      const kind = row.currency === "ton" ? "ton" : "stars";
      return {
        id: `bet-${row.id}`,
        kind,
        player: maskName(row.display_name),
        bg: kind === "ton" ? "linear-gradient(145deg,#38bdf8,#0369a1)" : "linear-gradient(145deg,#fbbf24,#b45309)",
        tone: "color" as const,
        title: kind === "ton" ? `${payout.toFixed(2)} TON` : `${Math.round(payout)} Stars`,
        subtitle: row.game,
      };
    });

    return Response.json(
      { wins },
      { headers: { "cache-control": "public, max-age=2" } },
    );
  } catch {
    return Response.json({ wins: [] });
  }
}
