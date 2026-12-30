/**
 * The channel bot: posts real events to a Telegram channel and relays private messages to the operators.
 * Everything it posts is read from the database; nothing is made up, and players are shown only as
 * an anonymous tag. Needs its own bot token (CHANNEL_BOT_TOKEN), made in BotFather and added to the
 * channel as an administrator with the right to post.
 */

import { adminTelegramIds } from "@/lib/admin";
import { getCase } from "@/lib/cases";
import { sql } from "@/lib/db";
import { drawDueRaffles, ensureRaffles, anonTag } from "@/lib/rewards";
import { GIFT_COLLECTIONS } from "@/lib/telegramGifts";

export type ChannelConfig = {
  token: string;
  /** @channelname or the numeric -100… id. */
  channel: string;
  /** Public address of the mini app deployment, for the pictures. */
  appUrl: string;
  /** Link that opens the mini app, shown under every post. */
  appLink: string;
};

export function channelConfig(): ChannelConfig | null {
  const token = process.env.CHANNEL_BOT_TOKEN?.trim() ?? "";
  const channel = process.env.CHANNEL_ID?.trim() ?? "";
  if (!token || !channel) return null;
  return {
    token,
    channel,
    appUrl: (process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "").replace(/\/$/, ""),
    appLink: process.env.CHANNEL_APP_LINK?.trim() ?? "",
  };
}

/** A win is posted when it is at least this much in TON, and a multiple of the stake. */
export const WIN_MIN_TON = 5;
export const WIN_MIN_MULT_GAME = 5;
export const WIN_MIN_MULT_CASE = 3;
export const MAX_POSTS_PER_TICK = 5;
/** The daily summary goes out after this hour, UTC. */
export const DIGEST_HOUR_UTC = 17;

/* —— pure helpers —— */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const fmt = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });

export function gameTitle(game: string): string {
  if (game === "slots") return "Слоты";
  if (game === "roulette") return "Рулетка";
  if (game === "dice") return "Кости";
  if (game.startsWith("case_")) {
    const def = getCase(game.slice(5));
    return def ? `Кейс «${def.name}»` : "Кейс";
  }
  return "Игра";
}

export type WinInfo = {
  betId: number;
  playerId: string;
  game: string;
  stake: number;
  payout: number;
  giftSlug: string | null;
};

/** Whether a finished bet is worth a post. */
export function isPostableWin(w: Pick<WinInfo, "game" | "stake" | "payout">): boolean {
  if (!(w.stake > 0) || !(w.payout >= WIN_MIN_TON)) return false;
  const need = w.game.startsWith("case_") ? WIN_MIN_MULT_CASE : WIN_MIN_MULT_GAME;
  return w.payout >= w.stake * need;
}

export function winText(w: WinInfo, appLink: string): string {
  const mult = w.payout / w.stake;
  const gift = w.giftSlug ? GIFT_COLLECTIONS.find((c) => c.slug === w.giftSlug)?.name : null;
  const lines = [
    "🏆 <b>Крупный выигрыш!</b>",
    "",
    `${esc(anonTag(w.playerId))} выиграл <b>${fmt(w.payout)} TON</b>`,
    `${esc(gameTitle(w.game))} · ставка ${fmt(w.stake)} TON · x${fmt(mult)}`,
  ];
  if (gift) lines.push(`🎁 Подарок: ${esc(gift)}`);
  if (appLink) lines.push("", `🎮 <a href="${esc(appLink)}">Играть в Nova Gift</a>`);
  return lines.join("\n");
}

export type MessageKind = "deposit" | "stars" | "withdraw" | "other";

/** A rough label for the operator; it only helps to sort the inbox. */
export function classifyMessage(text: string): MessageKind {
  const t = text.toLowerCase();
  if (/вывод|вывести|снять|забрать|withdraw/.test(t)) return "withdraw";
  if (/звезд|звёзд|stars?\b|⭐/.test(t)) return "stars";
  if (/пополн|деп|депозит|\bton\b|тон|оплат|не пришл/.test(t)) return "deposit";
  return "other";
}

const KIND_LABEL: Record<MessageKind, string> = {
  deposit: "💰 Пополнение TON",
  stars: "⭐ Пополнение звёздами",
  withdraw: "🎁 Вывод",
  other: "✉️ Сообщение",
};

export function inboxHeader(kind: MessageKind, from: { id: number; first_name?: string; username?: string }): string {
  const name = [from.first_name, from.username ? `@${from.username}` : ""].filter(Boolean).join(" ");
  return `${KIND_LABEL[kind]}\nОт: ${esc(name || "без имени")} · id ${from.id}\n\n`;
}

/* —— Bot API —— */

type ApiReply<T> = { ok: boolean; result?: T; description?: string; error_code?: number };

export async function botApi<T = unknown>(
  token: string,
  method: string,
  body: Record<string, unknown>,
): Promise<ApiReply<T>> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as ApiReply<T>;
  } catch (error) {
    return { ok: false, description: error instanceof Error ? error.message : "network" };
  }
}

/** A picture with a caption; when the picture is refused the caption goes out as plain text. */
async function post(cfg: ChannelConfig, text: string, photoUrl: string | null): Promise<boolean> {
  if (photoUrl) {
    const sent = await botApi(cfg.token, "sendPhoto", {
      chat_id: cfg.channel,
      photo: photoUrl,
      caption: text,
      parse_mode: "HTML",
    });
    if (sent.ok) return true;
  }
  const sent = await botApi(cfg.token, "sendMessage", {
    chat_id: cfg.channel,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  });
  return sent.ok;
}

async function notifyAdmins(cfg: ChannelConfig, text: string): Promise<void> {
  await Promise.all(
    adminTelegramIds().map((chat_id) =>
      botApi(cfg.token, "sendMessage", { chat_id, text, parse_mode: "HTML" }),
    ),
  );
}

/* —— state kept between ticks —— */

async function kvGet(key: string): Promise<string | null> {
  const rows = await sql<{ value: string }>(`select value from app_kv where key = $1`, [key]);
  return rows[0]?.value ?? null;
}

async function kvSet(key: string, value: string): Promise<void> {
  await sql(
    `insert into app_kv (key, value, updated_at) values ($1, $2, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, value],
  );
}

/** Marks a one-off event as done; false when it was already marked. */
async function kvOnce(key: string): Promise<boolean> {
  const rows = await sql(
    `insert into app_kv (key, value, updated_at) values ($1, '1', now()) on conflict (key) do nothing returning key`,
    [key],
  );
  return rows.length > 0;
}

/** The first run starts from the present, so old history is never posted. */
async function cursor(key: string, latest: string): Promise<number> {
  const stored = await kvGet(key);
  if (stored !== null) return Number(stored);
  const rows = await sql<{ id: string | null }>(latest);
  const start = Number(rows[0]?.id ?? 0);
  await kvSet(key, String(start));
  return start;
}

/* —— the tick —— */

export type TickResult = {
  configured: boolean;
  posted: number;
  notified: number;
  errors: string[];
};

const REAL_PLAYER = `p.telegram_id is not null and not (p.telegram_id = any($1::bigint[]))`;

export async function runChannelTick(now = new Date()): Promise<TickResult> {
  const cfg = channelConfig();
  const out: TickResult = { configured: cfg !== null, posted: 0, notified: 0, errors: [] };
  if (!cfg) return out;
  const admins = adminTelegramIds();
  const photoFor = (slug: string | null) =>
    cfg.appUrl ? `${cfg.appUrl}/art/${slug ? `gifts/${slug}.webp` : "gem.png"}` : null;

  // 1. big wins, from real bets of real players
  {
    const from = await cursor("chbot:bet", "select max(id) as id from bets");
    const rows = await sql<{
      id: string;
      player_id: string;
      game: string;
      stake: string;
      payout: string;
      result: { gift?: { slug?: string } | null } | string | null;
    }>(
      `select b.id, b.player_id, b.game, b.stake, b.payout, b.result
       from bets b join players p on p.id = b.player_id
       where b.id > $2 and b.currency = 'ton' and ${REAL_PLAYER}
       order by b.id limit 200`,
      [admins, from],
    );
    let last = from;
    for (const r of rows) {
      const result = typeof r.result === "string" ? (JSON.parse(r.result) as { gift?: { slug?: string } | null }) : r.result;
      const win: WinInfo = {
        betId: Number(r.id),
        playerId: r.player_id,
        game: r.game,
        stake: Number(r.stake),
        payout: Number(r.payout),
        giftSlug: result?.gift?.slug ?? null,
      };
      if (isPostableWin(win)) {
        if (out.posted >= MAX_POSTS_PER_TICK) break;
        if (await post(cfg, winText(win, cfg.appLink), photoFor(win.giftSlug))) out.posted += 1;
        else out.errors.push(`win ${win.betId} not sent`);
      }
      last = win.betId;
    }
    if (last !== from) await kvSet("chbot:bet", String(last));
  }

  // 2. finished raffles, only while the players can take part in them
  if (process.env.REWARDS_OPEN?.trim() === "1") {
    await ensureRaffles(now.getTime());
    await drawDueRaffles();
    const drawn = await sql<{
      id: string;
      title: string;
      prize_name: string;
      prize_slug: string;
      winner_id: string | null;
      players: string;
      tickets: string;
    }>(
      `select r.id, r.title, r.prize_name, r.prize_slug, r.winner_id,
              (select count(*) from raffle_entries e where e.raffle_id = r.id) as players,
              (select coalesce(sum(tickets), 0) from raffle_entries e where e.raffle_id = r.id) as tickets
       from raffles r where r.status = 'drawn' and r.drawn_at > now() - interval '2 days'`,
    );
    for (const r of drawn) {
      if (out.posted >= MAX_POSTS_PER_TICK) break;
      if (!(await kvOnce(`chbot:raffle:${r.id}`))) continue;
      const lines = [
        `🎟 <b>${esc(r.title)} завершён</b>`,
        "",
        `Приз: <b>${esc(r.prize_name)}</b>`,
        r.winner_id ? `Победитель: ${esc(anonTag(r.winner_id))}` : "Участников не было, приз остаётся до следующего розыгрыша",
        `Участников: ${r.players} · билетов: ${fmt(Number(r.tickets))}`,
      ];
      if (cfg.appLink) lines.push("", `🎮 <a href="${esc(cfg.appLink)}">Участвовать в следующем</a>`);
      if (await post(cfg, lines.join("\n"), photoFor(r.prize_slug))) out.posted += 1;
      else out.errors.push(`raffle ${r.id} not sent`);
    }
  }

  // 3. one summary a day, from the last 24 hours
  if (now.getUTCHours() >= DIGEST_HOUR_UTC && out.posted < MAX_POSTS_PER_TICK) {
    const day = now.toISOString().slice(0, 10);
    if (await kvOnce(`chbot:digest:${day}`)) {
      const s = await sql<{ n: string; stake: string | null; payout: string | null; players: string }>(
        `select count(*) as n, sum(b.stake) as stake, sum(b.payout) as payout, count(distinct b.player_id) as players
         from bets b join players p on p.id = b.player_id
         where b.created_at > now() - interval '24 hours' and b.currency = 'ton' and ${REAL_PLAYER}`,
        [admins],
      );
      const n = Number(s[0]?.n ?? 0);
      if (n > 0) {
        const best = await sql<{ game: string; stake: string; payout: string; player_id: string }>(
          `select b.game, b.stake, b.payout, b.player_id
           from bets b join players p on p.id = b.player_id
           where b.created_at > now() - interval '24 hours' and b.currency = 'ton' and ${REAL_PLAYER}
           order by b.payout desc limit 1`,
          [admins],
        );
        const lines = [
          "📊 <b>Итоги дня</b>",
          "",
          `Игроков: ${s[0]!.players}`,
          `Игр сыграно: ${fmt(n)}`,
          `Поставлено: ${fmt(Number(s[0]!.stake ?? 0))} TON`,
          `Выплачено: ${fmt(Number(s[0]!.payout ?? 0))} TON`,
        ];
        const b = best[0];
        if (b && Number(b.payout) > 0) {
          lines.push(`Лучший выигрыш: ${fmt(Number(b.payout))} TON (${esc(gameTitle(b.game))}, ${esc(anonTag(b.player_id))})`);
        }
        if (cfg.appLink) lines.push("", `🎮 <a href="${esc(cfg.appLink)}">Играть в Nova Gift</a>`);
        if (await post(cfg, lines.join("\n"), null)) out.posted += 1;
        else out.errors.push("digest not sent");
      }
    }
  }

  // 4. money coming in, to the operators only
  {
    const from = await cursor("chbot:ledger", "select max(id) as id from ledger");
    const rows = await sql<{
      id: string;
      amount: string;
      kind: string;
      currency: string;
      meta: { stars?: number } | string | null;
      username: string | null;
      display_name: string;
      telegram_id: string | null;
    }>(
      `select l.id, l.amount, l.kind, l.currency, l.meta, p.username, p.display_name, p.telegram_id
       from ledger l join players p on p.id = l.player_id
       where l.id > $1 and l.kind in ('ton_payment', 'stars_payment') and p.telegram_id is not null
       order by l.id limit 50`,
      [from],
    );
    for (const r of rows) {
      const unit = r.currency === "stars" ? "★" : "TON";
      const who = r.username ? `@${r.username}` : r.display_name;
      await notifyAdmins(
        cfg,
        `💰 <b>Пополнение</b>\n+${fmt(Number(r.amount))} ${unit}\nИгрок: ${esc(who)} · id ${r.telegram_id}`,
      );
      out.notified += 1;
    }
    if (rows.length) await kvSet("chbot:ledger", String(rows[rows.length - 1]!.id));
  }

  return out;
}

/* —— messages written to the bot —— */

type TgMessage = {
  message_id: number;
  from?: { id: number; first_name?: string; username?: string; is_bot?: boolean };
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  reply_to_message?: { message_id: number };
};

/**
 * A private message from a player is copied to every operator; an operator who replies to that copy
 * answers the player through the bot.
 */
export async function handleChannelBotUpdate(update: { message?: TgMessage }): Promise<void> {
  const cfg = channelConfig();
  const msg = update.message;
  if (!cfg || !msg?.from || msg.from.is_bot || msg.chat.type !== "private") return;
  const admins = adminTelegramIds();
  const text = (msg.text ?? msg.caption ?? "").trim();

  if (admins.includes(msg.from.id)) {
    const to = msg.reply_to_message ? await kvGet(`chbot:fwd:${msg.chat.id}:${msg.reply_to_message.message_id}`) : null;
    if (!to) {
      await botApi(cfg.token, "sendMessage", {
        chat_id: msg.chat.id,
        text: "Чтобы ответить игроку, ответьте (reply) на пересланное им сообщение.",
      });
      return;
    }
    const sent = await botApi(cfg.token, "copyMessage", {
      chat_id: Number(to),
      from_chat_id: msg.chat.id,
      message_id: msg.message_id,
    });
    await botApi(cfg.token, "sendMessage", {
      chat_id: msg.chat.id,
      text: sent.ok ? "Отправлено игроку." : `Не отправлено: ${sent.description ?? "ошибка"}`,
    });
    return;
  }

  if (text.startsWith("/start")) {
    await botApi(cfg.token, "sendMessage", {
      chat_id: msg.chat.id,
      text: "Здравствуйте! Напишите сюда свой вопрос по пополнению или выводу, и администратор ответит вам.",
    });
    return;
  }

  const header = inboxHeader(classifyMessage(text), msg.from);
  for (const adminId of admins) {
    const head = await botApi<{ message_id: number }>(cfg.token, "sendMessage", {
      chat_id: adminId,
      text: header + (text ? esc(text) : "<i>(вложение)</i>"),
      parse_mode: "HTML",
    });
    if (!head.ok || !head.result) continue;
    await kvSet(`chbot:fwd:${adminId}:${head.result.message_id}`, String(msg.chat.id));
    if (!text) {
      const copy = await botApi<{ message_id: number }>(cfg.token, "copyMessage", {
        chat_id: adminId,
        from_chat_id: msg.chat.id,
        message_id: msg.message_id,
      });
      if (copy.ok && copy.result) await kvSet(`chbot:fwd:${adminId}:${copy.result.message_id}`, String(msg.chat.id));
    }
  }
  await botApi(cfg.token, "sendMessage", {
    chat_id: msg.chat.id,
    text: "Сообщение передано администратору. Ответ придёт сюда.",
  });
}
