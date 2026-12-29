import { requirePlayer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { getStarsTonRate } from "@/lib/rates";
import { tonDepositsEnabled, tonReceiveAddress, toNano, usdtWalletOf } from "@/lib/ton";
import {
  commentPayload,
  USDT_GAS_NANO,
  usdtToTon,
  usdtToUnits,
  usdtTransferPayload,
} from "@/lib/usdt";
import { Address } from "@ton/core";
import { randomUUID } from "node:crypto";

const LIMITS = { ton: [0.05, 100], usdt: [0.5, 300] } as const;

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (!tonDepositsEnabled()) {
    return Response.json({ error: "ton_receive_not_configured" }, { status: 503 });
  }

  const limited = rateLimit(`ton-intent:${auth.player.id}`, 15, 60 * 1000);
  if (!limited.ok) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as {
    asset?: string;
    amount?: number;
    sender?: string;
  } | null;
  const asset = body?.asset;
  if (asset !== "ton" && asset !== "usdt") {
    return Response.json({ error: "bad_asset" }, { status: 400 });
  }
  const amount = Math.round(Number(body?.amount) * 1e6) / 1e6;
  const [min, max] = LIMITS[asset];
  if (!Number.isFinite(amount) || amount < min || amount > max) {
    return Response.json({ error: "bad_amount" }, { status: 400 });
  }

  const id = randomUUID().replace(/-/g, "").slice(0, 16);
  const memo = `kasino:${id}`;
  const receive = tonReceiveAddress();
  let message = { address: receive, amount: toNano(amount), payload: commentPayload(memo) };
  let credit = amount;

  if (asset === "usdt") {
    let sender: string;
    try {
      sender = Address.parse(body?.sender ?? "").toString();
    } catch {
      return Response.json({ error: "bad_sender" }, { status: 400 });
    }
    const rate = await getStarsTonRate();
    if (rate.source === "fallback") {
      return Response.json({ error: "rate_unavailable" }, { status: 503 });
    }
    credit = usdtToTon(amount, rate.tonUsd);
    const wallet = await usdtWalletOf(sender);
    if (wallet === undefined) {
      return Response.json({ error: "toncenter_unavailable" }, { status: 503 });
    }
    if (!wallet || wallet.units < usdtToUnits(amount)) {
      return Response.json({ error: "not_enough_usdt" }, { status: 400 });
    }
    message = {
      address: wallet.address,
      amount: USDT_GAS_NANO,
      payload: usdtTransferPayload({ amount, to: receive, responseTo: sender, memo }),
    };
  }

  await sql(
    `insert into ton_deposits (id, player_id, amount, memo, status, asset, asset_amount)
     values ($1, $2, $3, $4, 'pending', $5, $6)`,
    [id, auth.player.id, credit, memo, asset, asset === "usdt" ? amount : null],
  );

  return Response.json({ depositId: id, message });
}
