import { parseRefParam, savePendingRef } from "./referrals";
import { telegramApi } from "./telegram";

export type TelegramUpdate = {
  update_id?: number;
  message?: {
    message_id?: number;
    chat: { id: number; type?: string };
    from?: { id: number; first_name?: string; username?: string };
    text?: string;
    successful_payment?: {
      currency: string;
      total_amount: number;
      invoice_payload: string;
      telegram_payment_charge_id: string;
    };
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number } };
  };
  pre_checkout_query?: {
    id: string;
    from?: { id: number; username?: string; first_name?: string };
    currency: string;
    total_amount: number;
    invoice_payload: string;
  };
};

export function appPublicUrl(): string {
  const raw =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "";
  return raw.replace(/\/$/, "");
}

export function miniAppKeyboard() {
  const url = appPublicUrl();
  if (!url) return undefined;
  return {
    inline_keyboard: [
      [{ text: "Открыть Nova Gift", web_app: { url } }],
      [
        { text: "Баланс", callback_data: "balance_help" },
        { text: "Помощь", callback_data: "help" },
      ],
    ],
  };
}

/** Persistent reply keyboard with Web App button (shows under the chat input). */
export function miniAppReplyKeyboard() {
  const url = appPublicUrl();
  if (!url) return undefined;
  return {
    keyboard: [[{ text: "Открыть Nova Gift", web_app: { url } }]],
    resize_keyboard: true,
    is_persistent: true,
  };
}

export function welcomeText(name?: string) {
  const who = name ? `, ${name}` : "";
  return (
    `Добро пожаловать в *Nova Gift*${who}!\n\n` +
    `Подарки, *Telegram Stars* и *TON* прямо в мини-приложении.\n\n` +
    `• Улучшение\n• Race · Mines · Spins · Plinko\n\n` +
    `Нажмите кнопку ниже — откроется Mini App.`
  );
}

export async function sendWelcome(chatId: number, firstName?: string) {
  const url = appPublicUrl();
  const inline = miniAppKeyboard();
  const reply = miniAppReplyKeyboard();

  // Prefer the persistent reply keyboard (easy to tap); also send inline if needed.
  const first = await telegramApi("sendMessage", {
    chat_id: chatId,
    text: url
      ? welcomeText(firstName)
      : `${welcomeText(firstName)}\n\n_Ссылка Mini App ещё не настроена (APP_URL)._`,
    parse_mode: "Markdown",
    reply_markup: reply || inline,
  });

  if (reply && inline) {
    await telegramApi("sendMessage", {
      chat_id: chatId,
      text: "Или откройте по кнопке ниже:",
      reply_markup: inline,
    });
  }
  return first;
}

export async function sendHelp(chatId: number) {
  const url = appPublicUrl();
  return telegramApi("sendMessage", {
    chat_id: chatId,
    text:
      "*Команды Nova Gift*\n\n" +
      "/start — открыть приложение\n" +
      "/play — кнопка Mini App\n" +
      "/help — эта справка\n\n" +
      (url
        ? `Mini App: ${url}`
        : "_APP\\_URL ещё не задан — кнопка Web App появится после настройки._"),
    parse_mode: "Markdown",
    reply_markup: miniAppKeyboard(),
  });
}

/** Configure Bot API side: commands + persistent Menu Button → Mini App. */
export async function configureTelegramBot(webhookBaseUrl?: string) {
  const url = appPublicUrl();
  const results: Record<string, unknown> = {};

  results.setMyCommands = await telegramApi("setMyCommands", {
    commands: [
      { command: "start", description: "Открыть Nova Gift" },
      { command: "play", description: "Кнопка мини-приложения" },
      { command: "help", description: "Справка" },
    ],
  });

  if (url) {
    results.setChatMenuButton = await telegramApi("setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Nova Gift",
        web_app: { url },
      },
    });
  } else {
    results.setChatMenuButton = { ok: false, description: "APP_URL is not set" };
  }

  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const base = (webhookBaseUrl || url).replace(/\/$/, "");
  if (base && secret) {
    results.setWebhook = await telegramApi("setWebhook", {
      url: `${base}/api/telegram/webhook`,
      secret_token: secret,
      allowed_updates: [
        "message",
        "callback_query",
        "pre_checkout_query",
      ],
      drop_pending_updates: true,
    });
  } else {
    results.setWebhook = {
      ok: false,
      description: "Need APP_URL (or webhook base) and TELEGRAM_WEBHOOK_SECRET",
    };
  }

  results.getMe = await telegramApi<{ username?: string; id: number }>("getMe", {});
  return results;
}

export async function handleBotMessage(update: TelegramUpdate): Promise<void> {
  if (update.callback_query) {
    const chatId = update.callback_query.message?.chat.id;
    const data = update.callback_query.data;
    await telegramApi("answerCallbackQuery", {
      callback_query_id: update.callback_query.id,
    });
    if (!chatId) return;
    if (data === "help" || data === "balance_help") {
      await sendHelp(chatId);
    }
    return;
  }

  const message = update.message;
  if (!message?.chat?.id || message.successful_payment) return;

  const text = message.text?.trim() || "";
  const chatId = message.chat.id;
  const firstName = message.from?.first_name;

  if (text === "/start" || text.startsWith("/start ") || text === "/play") {
    const code = parseRefParam(text.slice("/start ".length));
    if (code && message.from) {
      await savePendingRef(message.from.id, code).catch((error: unknown) => {
        console.error("referral save failed", error);
      });
    }
    await sendWelcome(chatId, firstName);
    return;
  }

  if (text === "/help" || text.startsWith("/help ")) {
    await sendHelp(chatId);
  }
}
