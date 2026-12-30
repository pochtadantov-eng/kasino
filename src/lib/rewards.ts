/** Profile stats, tickets, raffles and tasks. Server only. */

import { createHash, randomInt } from "node:crypto";
import { adminTelegramIds } from "@/lib/admin";
import { sql } from "@/lib/db";
import { fetchGiftFloors } from "@/lib/giftFloors";
import { findCollection, grantGift } from "@/lib/giftInventory";
import { creditBalance } from "@/lib/players";
import {
  depositBlocks,
  levelFor,
  LEVELS,
  ticketsForBlock,
  DEPOSIT_STEP_TON,
  VIP_MIN_LEVEL,
} from "@/lib/levels";
import { nextDrawEnd } from "@/lib/ratingShared";
import type { ProfileData, RaffleDto, TaskDto } from "@/lib/rewardsShared";
import { giftTonPrice } from "@/lib/upgradeOdds";

/** Tickets, raffles and tasks stay shut for everyone, operators included, until REWARDS_OPEN=1. */
export function rewardsOpen(): boolean {
  return process.env.REWARDS_OPEN?.trim() === "1";
}

const WEEK_MS = 7 * 86_400_000;
/** More than this many deposit blocks are never granted in one call. */
const MAX_BLOCKS_PER_SYNC = 20_000;

/** Defaults for the prizes; change them here. A collection that does not exist is skipped. */
export const WEEKLY_PRIZES = ["voodoodoll", "ionicdryer", "nekohelmet", "signetring", "toybear"];
export const VIP_PRIZES = ["durovscap", "resistancedog", "heartlocket"];

export async function depositedTon(playerId: string): Promise<number> {
  const rows = await sql<{ total: string | null }>(
    `select sum(amount) as total from ledger
     where player_id = $1 and currency = 'ton' and kind in ('ton_payment', 'stars_convert')`,
    [playerId],
  );
  return Number(rows[0]?.total ?? 0);
}

/** Everything the player has staked in TON; this is what sets the level. */
export async function turnoverTon(playerId: string): Promise<number> {
  const rows = await sql<{ total: string | null }>(
    `select sum(stake) as total from bets where player_id = $1 and currency = 'ton'`,
    [playerId],
  );
  return Number(rows[0]?.total ?? 0);
}

const PLAYBONUS_MIN = 0.01;

/** Turnover the PLAYBONUS has already been paid for, kept per player. */
async function playbonusMark(playerId: string): Promise<{ key: string; value: string | null }> {
  const key = `playbonus:${playerId}`;
  const rows = await sql<{ value: string }>(`select value from app_kv where key = $1`, [key]);
  return { key, value: rows[0]?.value ?? null };
}

/** What the PLAYBONUS pot holds: the current level's rate on the TON staked since the last claim. */
export async function playbonusPending(playerId: string, staked: number): Promise<{ pending: number; rate: number }> {
  const rate = levelFor(staked).playbonus;
  const mark = await playbonusMark(playerId);
  const since = Math.max(0, staked - Number(mark.value ?? 0));
  return { pending: Math.floor(((since * rate) / 100) * 100) / 100, rate };
}

export type PlaybonusClaim = { ok: true; amount: number } | { ok: false; error: "nothing" | "busy" };

/** Moves the pot to the TON balance. The marker moves first and only once, so two taps pay once. */
export async function claimPlaybonus(playerId: string): Promise<PlaybonusClaim> {
  const staked = await turnoverTon(playerId);
  const { pending, rate } = await playbonusPending(playerId, staked);
  if (rate <= 0 || pending < PLAYBONUS_MIN) return { ok: false, error: "nothing" };
  const mark = await playbonusMark(playerId);
  const moved =
    mark.value === null
      ? await sql(
          `insert into app_kv (key, value, updated_at) values ($1, $2, now()) on conflict (key) do nothing returning key`,
          [mark.key, String(staked)],
        )
      : await sql(
          `update app_kv set value = $3, updated_at = now() where key = $1 and value = $2 returning key`,
          [mark.key, mark.value, String(staked)],
        );
  if (!moved[0]) return { ok: false, error: "busy" };
  try {
    await creditBalance(playerId, "ton", pending, "playbonus", { staked, rate });
  } catch (error) {
    // the pot was not paid, so put the marker back
    await sql(`update app_kv set value = $2 where key = $1`, [mark.key, mark.value ?? "0"]);
    throw error;
  }
  return { ok: true, amount: pending };
}

/** Pays the one-time tickets of every level reached so far; each is paid once. */
export async function syncLevelTickets(playerId: string, staked: number): Promise<void> {
  const reached = LEVELS.filter((l) => l.reward > 0 && staked >= l.from);
  if (!reached.length) return;
  await sql(
    `with ins as (
       insert into ticket_ledger (player_id, amount, kind, ref)
       select $1, r.amount, 'level', 'l' || r.idx
       from unnest($2::int[], $3::int[]) as r(idx, amount)
       on conflict (player_id, kind, ref) do nothing
       returning amount
     )
     update players set tickets = tickets + coalesce((select sum(amount) from ins), 0)::int
     where id = $1`,
    [playerId, reached.map((l) => l.index), reached.map((l) => l.reward)],
  );
}

/** Grants the tickets earned by deposits that have not been paid out yet; safe to call at any time. */
export async function syncDepositTickets(playerId: string, deposited?: number): Promise<number> {
  const total = deposited ?? (await depositedTon(playerId));
  const blocks = Math.min(depositBlocks(total), MAX_BLOCKS_PER_SYNC);
  const perBlock = ticketsForBlock(levelFor(await turnoverTon(playerId)));
  const rows = await sql<{ tickets: number }>(
    `with ins as (
       insert into ticket_ledger (player_id, amount, kind, ref)
       select $1, $3::int, 'deposit', 'b' || n from generate_series(1, $2::int) as n
       on conflict (player_id, kind, ref) do nothing
       returning amount
     ), upd as (
       update players set tickets = tickets + coalesce((select sum(amount) from ins), 0)::int
       where id = $1
       returning tickets
     )
     select tickets from upd`,
    [playerId, blocks, perBlock],
  );
  return Number(rows[0]?.tickets ?? 0);
}

export async function getProfile(playerId: string, name: string, telegramId: number | null): Promise<ProfileData> {
  const deposited = await depositedTon(playerId);
  await syncLevelTickets(playerId, await turnoverTon(playerId));
  const tickets = await syncDepositTickets(playerId, deposited);
  const bets = await sql<{ wagered: string | null; won: string | null; n: string }>(
    `select sum(stake) as wagered, sum(payout) as won, count(*) as n
     from bets where player_id = $1 and currency = 'ton'`,
    [playerId],
  );
  const wd = await sql<{ status: string; n: string }>(
    `select status, count(*) as n from gift_withdrawals where player_id = $1 group by status`,
    [playerId],
  );
  const count = (status: string) => Number(wd.find((r) => r.status === status)?.n ?? 0);
  const into = deposited % DEPOSIT_STEP_TON;
  return {
    name,
    deposited,
    wagered: Number(bets[0]?.wagered ?? 0),
    won: Number(bets[0]?.won ?? 0),
    bets: Number(bets[0]?.n ?? 0),
    withdrawnGifts: count("sent"),
    pendingWithdrawals: count("pending"),
    tickets,
    nextTicketsIn: Math.round((DEPOSIT_STEP_TON - into) * 100) / 100,
    isAdmin: telegramId != null && adminTelegramIds().includes(telegramId),
    playbonus: { ...(await playbonusPending(playerId, Number(bets[0]?.wagered ?? 0))), open: rewardsOpen() },
  };
}

/* —— raffles —— */

function pickBy<T>(list: T[], salt: number): T {
  return list[Math.abs(salt) % list.length]!;
}

/** Makes this week's two raffles if they are not there yet. */
export async function ensureRaffles(now = Date.now()): Promise<void> {
  const end = nextDrawEnd(now);
  const start = end - WEEK_MS;
  const week = Math.floor(start / WEEK_MS);
  const kinds = [
    { kind: "weekly" as const, title: "Еженедельный розыгрыш", prizes: WEEKLY_PRIZES, minLevel: 0 },
    { kind: "vip" as const, title: "VIP-розыгрыш", prizes: VIP_PRIZES, minLevel: VIP_MIN_LEVEL },
  ];
  for (const k of kinds) {
    const usable = k.prizes.filter((slug) => findCollection(slug));
    if (!usable.length) continue;
    const slug = pickBy(usable, week);
    const collection = findCollection(slug)!;
    await sql(
      `insert into raffles (id, kind, title, prize_slug, prize_name, min_level, starts_at, ends_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (id) do nothing`,
      [
        `${k.kind}-${start}`,
        k.kind,
        k.title,
        slug,
        collection.name,
        k.minLevel,
        new Date(start).toISOString(),
        new Date(end).toISOString(),
      ],
    );
  }
}

type RaffleRow = {
  id: string;
  kind: "weekly" | "vip";
  title: string;
  prize_slug: string;
  prize_name: string;
  min_level: number;
  ends_at: string | Date;
  status: "open" | "drawn";
  winner_id: string | null;
  prize_granted: boolean;
};

/** Each ticket is one equal chance: a player's odds are their tickets over all tickets. */
export function pickWinner(entries: { playerId: string; tickets: number }[], roll: (max: number) => number): string | null {
  const total = entries.reduce((sum, e) => sum + e.tickets, 0);
  if (!(total > 0)) return null;
  let point = roll(total);
  for (const e of entries) {
    if (point < e.tickets) return e.playerId;
    point -= e.tickets;
  }
  return entries[entries.length - 1]!.playerId;
}

/** Draws every raffle whose time is up, then hands out prizes that are still owed. */
export async function drawDueRaffles(): Promise<void> {
  const due = await sql<RaffleRow>(`select * from raffles where status = 'open' and ends_at <= now()`);
  for (const r of due) {
    const entries = await sql<{ player_id: string; tickets: number }>(
      `select player_id, tickets from raffle_entries where raffle_id = $1 order by player_id`,
      [r.id],
    );
    const winner = pickWinner(
      entries.map((e) => ({ playerId: e.player_id, tickets: Number(e.tickets) })),
      (max) => randomInt(0, max),
    );
    // only one caller can move it out of 'open'
    await sql(
      `update raffles set status = 'drawn', winner_id = $2, drawn_at = now(), prize_granted = $3
       where id = $1 and status = 'open'`,
      [r.id, winner, winner === null],
    );
  }
  const owed = await sql<RaffleRow>(
    `select * from raffles where status = 'drawn' and winner_id is not null and prize_granted = false`,
  );
  for (const r of owed) {
    const collection = findCollection(r.prize_slug);
    if (!collection) continue;
    const floors = await fetchGiftFloors();
    const ton = giftTonPrice(collection.slug, 1.6, floors.bySlug);
    await grantGift(r.winner_id!, {
      id: `raffle:${r.id}`,
      slug: collection.slug,
      name: collection.name,
      model: collection.models[0] ?? "Default",
      nftId: 1 + randomInt(0, Math.min(collection.maxId, 400)),
      multiplier: Math.max(0.01, Number((ton / 10).toFixed(4))),
      source: "raffle",
      sellable: true,
    });
    await sql(`update raffles set prize_granted = true where id = $1`, [r.id]);
  }
}

export function anonTag(playerId: string): string {
  return `Игрок ••${createHash("sha1").update(playerId).digest("hex").slice(0, 4)}`;
}

export async function listRaffles(playerId: string, deposited: number): Promise<RaffleDto[]> {
  await ensureRaffles();
  await drawDueRaffles();
  const level = levelFor(await turnoverTon(playerId)).index;
  const rows = await sql<RaffleRow>(
    `select * from raffles
     where status = 'open' or drawn_at > now() - interval '3 days'
     order by status, kind, ends_at desc
     limit 12`,
  );
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const totals = await sql<{ raffle_id: string; tickets: string; players: string }>(
    `select raffle_id, sum(tickets) as tickets, count(*) as players
     from raffle_entries where raffle_id = any($1::text[]) group by raffle_id`,
    [ids],
  );
  const mine = await sql<{ raffle_id: string; tickets: number }>(
    `select raffle_id, tickets from raffle_entries where raffle_id = any($1::text[]) and player_id = $2`,
    [ids, playerId],
  );
  const floors = (await fetchGiftFloors()).bySlug;
  return rows.map((r) => {
    const total = Number(totals.find((t) => t.raffle_id === r.id)?.tickets ?? 0);
    const my = Number(mine.find((m) => m.raffle_id === r.id)?.tickets ?? 0);
    const floor = floors[r.prize_slug];
    return {
      id: r.id,
      kind: r.kind,
      title: r.title,
      prize: { slug: r.prize_slug, name: r.prize_name, ton: typeof floor === "number" ? floor : null },
      minLevel: r.min_level,
      locked: level < r.min_level,
      endsAt: new Date(r.ends_at).getTime(),
      status: r.status,
      totalTickets: total,
      participants: Number(totals.find((t) => t.raffle_id === r.id)?.players ?? 0),
      myTickets: my,
      myChance: total > 0 ? Math.round((my / total) * 10_000) / 100 : 0,
      won: r.status === "drawn" && r.winner_id === playerId,
      winnerTag: r.status === "drawn" && r.winner_id ? anonTag(r.winner_id) : null,
    };
  });
}

export type EnterResult =
  | { ok: true; tickets: number; entryTickets: number }
  | { ok: false; error: "not_found" | "closed" | "level" | "tickets" | "bad_amount" };

export async function enterRaffle(
  playerId: string,
  raffleId: string,
  amount: number,
  deposited: number,
): Promise<EnterResult> {
  if (!Number.isInteger(amount) || amount < 1 || amount > 1_000_000) return { ok: false, error: "bad_amount" };
  const found = await sql<RaffleRow>(`select * from raffles where id = $1`, [raffleId]);
  const raffle = found[0];
  if (!raffle) return { ok: false, error: "not_found" };
  if (levelFor(await turnoverTon(playerId)).index < raffle.min_level) return { ok: false, error: "level" };
  // the balance, the journal and the entry change in one statement, so a short balance changes nothing
  const rows = await sql<{ tickets: number; balance: number }>(
    `with spent as (
       update players set tickets = tickets - $3::int
       where id = $2 and tickets >= $3::int
         and exists (select 1 from raffles where id = $1 and status = 'open' and ends_at > now())
       returning id, tickets
     ), log as (
       insert into ticket_ledger (player_id, amount, kind, ref)
       select id, -$3::int, 'raffle_entry', $4 from spent
     ), entry as (
       insert into raffle_entries (raffle_id, player_id, tickets)
       select $1, id, $3::int from spent
       on conflict (raffle_id, player_id)
       do update set tickets = raffle_entries.tickets + excluded.tickets
       returning tickets
     )
     select entry.tickets as tickets, (select tickets from spent) as balance from entry`,
    [raffleId, playerId, amount, `${raffleId}:${Date.now()}:${randomInt(0, 1_000_000)}`],
  );
  if (!rows[0]) {
    const open = await sql(`select 1 from raffles where id = $1 and status = 'open' and ends_at > now()`, [raffleId]);
    return { ok: false, error: open.length ? "tickets" : "closed" };
  }
  return { ok: true, tickets: Number(rows[0].balance), entryTickets: Number(rows[0].tickets) };
}

/* —— tasks —— */

type TaskDef = {
  id: string;
  title: string;
  text: string;
  reward: number;
  target: number;
  metric: keyof Metrics;
};

type Metrics = {
  upgrades: number;
  upgradeWins: number;
  upgradeX2: number;
  upgradeX4: number;
  upgradeX8: number;
  casesOpened: number;
  casesBig: number;
  casesHuge: number;
  gamePlays: number;
  gameBigWin: number;
  deposited: number;
  invited: number;
  level: number;
};

/**
 * Rewards follow the effort; for scale, 10 TON of deposits gives 200 tickets.
 * One-time tasks, counted from what really happened in the account.
 */
export const TASKS: TaskDef[] = [
  { id: "upg_10", title: "Десять апгрейдов", text: "Прокрути апгрейдер 10 раз", reward: 300, target: 10, metric: "upgrades" },
  { id: "upg_50", title: "Апгрейд-марафон", text: "Прокрути апгрейдер 50 раз", reward: 2000, target: 50, metric: "upgrades" },
  { id: "upg_win_5", title: "Пять побед", text: "Выиграй 5 апгрейдов", reward: 700, target: 5, metric: "upgradeWins" },
  { id: "upg_x2_5", title: "Мастер иксов", text: "Выиграй 5 апгрейдов с множителем x2 или больше", reward: 2500, target: 5, metric: "upgradeX2" },
  { id: "upg_x4", title: "Икс четыре", text: "Выиграй апгрейд с множителем x4 или больше", reward: 3000, target: 1, metric: "upgradeX4" },
  { id: "upg_x8", title: "Икс восемь", text: "Выиграй апгрейд с множителем x8 или больше", reward: 8000, target: 1, metric: "upgradeX8" },
  { id: "case_25", title: "Коллекционер", text: "Открой 25 кейсов", reward: 400, target: 25, metric: "casesOpened" },
  { id: "case_100", title: "Кейс-маньяк", text: "Открой 100 кейсов", reward: 2000, target: 100, metric: "casesOpened" },
  { id: "case_big", title: "Дорогой вкус", text: "Открой кейс за 100 TON или дороже", reward: 1200, target: 1, metric: "casesBig" },
  { id: "case_huge", title: "Высшая лига", text: "Открой кейс за 300 TON или дороже", reward: 6000, target: 1, metric: "casesHuge" },
  { id: "play_100", title: "Постоянный игрок", text: "Сыграй 100 раз в слоты, рулетку или кости", reward: 800, target: 100, metric: "gamePlays" },
  { id: "play_500", title: "Завсегдатай", text: "Сыграй 500 раз в слоты, рулетку или кости", reward: 4000, target: 500, metric: "gamePlays" },
  { id: "win_x25", title: "Джекпот", text: "Выиграй в игре сумму в 25 раз больше ставки (три семёрки или число в рулетке)", reward: 3000, target: 1, metric: "gameBigWin" },
  { id: "win_x25_3", title: "Везунчик", text: "Сделай такой выигрыш в 25 раз больше ставки три раза", reward: 9000, target: 3, metric: "gameBigWin" },
  { id: "dep_100", title: "Серебряный путь", text: "Пополни баланс на 100 TON за всё время", reward: 800, target: 100, metric: "deposited" },
  { id: "dep_1000", title: "Золотой путь", text: "Пополни баланс на 1000 TON за всё время", reward: 6000, target: 1000, metric: "deposited" },
  { id: "invite_3", title: "Своя команда", text: "Пригласи 3 друзей, которые пополнят баланс", reward: 2500, target: 3, metric: "invited" },
  { id: "invite_10", title: "Реферальная сеть", text: "Пригласи 10 друзей, которые пополнят баланс", reward: 12_000, target: 10, metric: "invited" },
  { id: "level_diamond", title: "Алмазный статус", text: "Достигни уровня «Алмаз-Сапфир»", reward: 10_000, target: 3, metric: "level" },
];

async function metrics(playerId: string, deposited: number): Promise<Metrics> {
  const up = await sql<{ n: string; wins: string; x2: string; x4: string; x8: string }>(
    `select count(*) as n, count(*) filter (where win) as wins,
            count(*) filter (where win and target_ton >= source_ton * 2) as x2,
            count(*) filter (where win and target_ton >= source_ton * 4) as x4,
            count(*) filter (where win and target_ton >= source_ton * 8) as x8
     from upgrade_log where player_id = $1`,
    [playerId],
  );
  const bets = await sql<{ cases: string; big: string; huge: string; plays: string; jack: string }>(
    `select count(*) filter (where game like 'case\\_%') as cases,
            count(*) filter (where game like 'case\\_%' and stake >= 100) as big,
            count(*) filter (where game like 'case\\_%' and stake >= 300) as huge,
            count(*) filter (where game in ('slots', 'roulette', 'dice')) as plays,
            count(*) filter (where game in ('slots', 'roulette', 'dice') and payout >= stake * 25) as jack
     from bets where player_id = $1 and currency = 'ton'`,
    [playerId],
  );
  const inv = await sql<{ n: string }>(
    `select count(distinct player_id) as n from referral_earnings where referrer_id = $1`,
    [playerId],
  );
  return {
    upgrades: Number(up[0]?.n ?? 0),
    upgradeWins: Number(up[0]?.wins ?? 0),
    upgradeX2: Number(up[0]?.x2 ?? 0),
    upgradeX4: Number(up[0]?.x4 ?? 0),
    upgradeX8: Number(up[0]?.x8 ?? 0),
    casesOpened: Number(bets[0]?.cases ?? 0),
    casesBig: Number(bets[0]?.big ?? 0),
    casesHuge: Number(bets[0]?.huge ?? 0),
    gamePlays: Number(bets[0]?.plays ?? 0),
    gameBigWin: Number(bets[0]?.jack ?? 0),
    deposited,
    invited: Number(inv[0]?.n ?? 0),
    level: levelFor(await turnoverTon(playerId)).index,
  };
}

export async function listTasks(playerId: string, deposited: number): Promise<TaskDto[]> {
  const [m, claimed] = await Promise.all([
    metrics(playerId, deposited),
    sql<{ ref: string }>(`select ref from ticket_ledger where player_id = $1 and kind = 'task'`, [playerId]),
  ]);
  const done = new Set(claimed.map((c) => c.ref));
  return TASKS.map((t) => ({
    id: t.id,
    title: t.title,
    text: t.text,
    reward: t.reward,
    target: t.target,
    progress: Math.min(t.target, Math.floor(m[t.metric])),
    claimed: done.has(t.id),
  }));
}

export type ClaimResult =
  | { ok: true; reward: number; tickets: number }
  | { ok: false; error: "unknown" | "not_done" | "already" };

export async function claimTask(playerId: string, taskId: string, deposited: number): Promise<ClaimResult> {
  const def = TASKS.find((t) => t.id === taskId);
  if (!def) return { ok: false, error: "unknown" };
  const m = await metrics(playerId, deposited);
  if (Math.floor(m[def.metric]) < def.target) return { ok: false, error: "not_done" };
  const rows = await sql<{ tickets: number }>(
    `with ins as (
       insert into ticket_ledger (player_id, amount, kind, ref)
       values ($1, $2::int, 'task', $3)
       on conflict (player_id, kind, ref) do nothing
       returning amount
     ), upd as (
       update players set tickets = tickets + (select amount from ins)
       where id = $1 and exists (select 1 from ins)
       returning tickets
     )
     select tickets from upd`,
    [playerId, def.reward, def.id],
  );
  if (!rows[0]) return { ok: false, error: "already" };
  return { ok: true, reward: def.reward, tickets: Number(rows[0].tickets) };
}

