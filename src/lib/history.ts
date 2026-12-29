/** The player's balance operations, read straight from the ledger. */

import { CASES } from "@/lib/cases";
import { sql } from "@/lib/db";
import { GIFT_COLLECTIONS } from "@/lib/telegramGifts";
import type { HistoryFilter, Operation } from "@/lib/historyShared";

export const HISTORY_LIMIT = 100;

const GAMES: Record<string, string> = { slots: "Слоты", dice: "Кости", roulette: "Рулетка" };

type Row = {
  id: string | number;
  currency: "stars" | "ton";
  amount: string | number;
  kind: string;
  meta: Record<string, unknown> | string | null;
  created_at: string | Date;
};

function describe(kind: string, meta: Record<string, unknown>) {
  const game = GAMES[String(meta.game)] ?? "игра";
  const box = CASES.find((c) => c.id === meta.caseId)?.name;
  const gift = GIFT_COLLECTIONS.find((c) => c.slug === meta.slug)?.name;
  switch (kind) {
    case "bet":
      return `Ставка · ${game}`;
    case "payout":
      return `Выигрыш · ${game}`;
    case "case_open":
      return box ? `Кейс «${box}»` : "Открытие кейса";
    case "case_prize":
      return box ? `Приз из кейса «${box}»` : "Приз из кейса";
    case "gift_sell":
      return gift ? `Продажа подарка ${gift}` : "Продажа подарка";
    case "ton_payment":
      return meta.asset === "usdt" ? "Пополнение USDT" : "Пополнение TON";
    case "stars_payment":
      return "Пополнение звёздами";
    case "stars_convert":
      return "Звёзды переведены в TON";
    case "demo_deposit":
    case "ton_demo_deposit":
      return "Тестовое пополнение";
    case "admin_set":
      return "Изменение баланса администратором";
    default:
      return "Операция";
  }
}

export async function listOperations(playerId: string, filter: HistoryFilter): Promise<Operation[]> {
  const sign = filter === "in" ? "and amount > 0" : filter === "out" ? "and amount < 0" : "";
  const rows = await sql<Row>(
    `select id, currency, amount, kind, meta, created_at from ledger
     where player_id = $1 ${sign}
     order by created_at desc, id desc
     limit ${HISTORY_LIMIT}`,
    [playerId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    at: new Date(row.created_at).getTime(),
    currency: row.currency,
    amount: Number(row.amount),
    title: describe(row.kind, typeof row.meta === "string" ? JSON.parse(row.meta) : (row.meta ?? {})),
  }));
}
