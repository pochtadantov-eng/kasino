# Kasino

Telegram Mini App — казино на **Stars** и **TON**.

## Что внутри

- Слоты, европейская рулетка, кости
- Баланс в Stars и TON
- Telegram WebApp auth + демо-режим без бота
- Webhook бота: `/start`, Stars invoices, `successful_payment`
- Postgres (на Cursor Apps) / PGlite локально

## Локально

```bash
npm install
npm run dev
```

Откройте http://127.0.0.1:3000 — создастся демо-игрок со стартовым балансом.

## Telegram

1. Создайте бота в [@BotFather](https://t.me/BotFather)
2. Добавьте секреты: `TELEGRAM_BOT_TOKEN`, желательно `SESSION_SECRET`, `TELEGRAM_WEBHOOK_SECRET`, `APP_URL`
3. В BotFather укажите Web App URL на ваш деплой
4. Выставьте webhook:

```text
https://api.telegram.org/bot<TOKEN>/setWebhook?url=<APP>/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
```

Пока токен не задан, пополнение Stars/TON идёт как **демо-зачисление** — можно играть сразу.

## Игры

| Игра    | Выплаты                     |
|---------|-----------------------------|
| Слоты   | пара ×1.5, три ×6–25        |
| Рулетка | цвет/чётность ×2, число ×35 |
| Кости   | low/high ×1.92              |
