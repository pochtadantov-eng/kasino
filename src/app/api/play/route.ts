import { isOperator } from "@/lib/admin";
import { CLOSED } from "@/lib/closedGames";
import { getAdminLuck } from "@/lib/adminLuck";
import { requirePlayer } from "@/lib/auth";
import { parseCurrency, parseStake, playDice, playRoulette, playSlots } from "@/lib/games";
import { settleBet, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`play:${auth.player.id}`, 90, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    game?: string;
    currency?: string;
    stake?: number;
    pick?: string;
    betType?: string;
    betValue?: string | number;
  } | null;

  const game = body?.game;
  if ((game === "slots" || game === "dice" || game === "roulette") && CLOSED[game]) {
    return Response.json({ error: "game_closed" }, { status: 403 });
  }

  const currency = parseCurrency(body?.currency);
  if (!currency) return Response.json({ error: "bad_currency" }, { status: 400 });
  const stake = parseStake(body?.stake, currency);
  if (stake == null) return Response.json({ error: "bad_stake" }, { status: 400 });

  const forceWin =
    isOperator({ telegramId: auth.player.telegramId, demo: auth.demo }) &&
    (await getAdminLuck(auth.player.id)).gamesForceWin;

  try {
    if (body?.game === "slots") {
      const result = playSlots(stake, { forceWin });
      const player = await settleBet({
        playerId: auth.player.id,
        game: "slots",
        currency,
        stake,
        payout: result.payout,
        result,
      });
      return Response.json({ result, player: toSessionPlayer(player, auth.demo) });
    }

    if (body?.game === "dice") {
      const pick = body.pick === "high" ? "high" : body.pick === "low" ? "low" : null;
      if (!pick) return Response.json({ error: "bad_pick" }, { status: 400 });
      const result = playDice(stake, pick, { forceWin });
      const player = await settleBet({
        playerId: auth.player.id,
        game: "dice",
        currency,
        stake,
        payout: result.payout,
        result,
      });
      return Response.json({ result, player: toSessionPlayer(player, auth.demo) });
    }

    if (body?.game === "roulette") {
      let bet:
        | { type: "color"; value: "red" | "black" }
        | { type: "parity"; value: "even" | "odd" }
        | { type: "number"; value: number }
        | null = null;
      if (body.betType === "color" && (body.betValue === "red" || body.betValue === "black")) {
        bet = { type: "color", value: body.betValue };
      } else if (
        body.betType === "parity" &&
        (body.betValue === "even" || body.betValue === "odd")
      ) {
        bet = { type: "parity", value: body.betValue };
      } else if (body.betType === "number") {
        const n = Number(body.betValue);
        if (Number.isInteger(n) && n >= 0 && n <= 36) bet = { type: "number", value: n };
      }
      if (!bet) return Response.json({ error: "bad_bet" }, { status: 400 });
      const result = playRoulette(stake, bet, { forceWin });
      const player = await settleBet({
        playerId: auth.player.id,
        game: "roulette",
        currency,
        stake,
        payout: result.payout,
        result,
      });
      return Response.json({ result, player: toSessionPlayer(player, auth.demo) });
    }

    return Response.json({ error: "unknown_game" }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "play_failed";
    const status = message === "insufficient_balance" ? 400 : 500;
    return Response.json({ error: message }, { status });
  }
}
