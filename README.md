# Kasino — Telegram-бот + Mini App

Казино на **Stars** и **TON**: бот в Telegram открывает Mini App со слотами, рулеткой и костями.

## Как это устроено

| Часть | Назначение |
|--------|------------|
| Telegram-бот | `/start`, `/play`, `/help`, кнопка меню **Kasino** |
| Mini App (`/`) | Игры и кошелёк Stars / TON |
| Webhook | `/api/telegram/webhook` — сообщения и оплата Stars |
| Setup | `npm run telegram:setup` — команды, Menu Button, webhook |

## 1. Создайте бота в BotFather

1. Откройте [@BotFather](https://t.me/BotFather) → `/newbot`
2. Сохраните токен
3. (Опционально) `/setmenubutton` или доверьте это скрипту `telegram:setup`

## 2. Секреты приложения

В форме секретов или [Apps → App Secrets](https://cursor.com/dashboard/apps/security/secrets):

- **TELEGRAM_BOT_TOKEN** — токен от BotFather  
- **TELEGRAM_WEBHOOK_SECRET** — любая длинная случайная строка  
- **APP_URL** — публичный **HTTPS** URL Mini App (после публикации)

Без токена веб-демо работает локально; бот и реальные Stars — только с секретами.

## 3. Опубликуйте Mini App и привяжите бота

1. Подтвердите publish приложения (лучше **public**, чтобы Telegram открыл Web App)
2. Подставьте URL в `APP_URL`
3. На хосте с секретами:

```bash
npm run telegram:setup
```

Скрипт выставит:

- команды бота  
- Menu Button → Mini App  
- webhook на `APP_URL/api/telegram/webhook` с `secret_token`

4. Напишите боту `/start` — должна появиться кнопка **Открыть Kasino**

## Локальная разработка

```bash
npm install
npm run dev
```

Демо в браузере: http://127.0.0.1:3000  

Бот с long polling (нужны `TELEGRAM_BOT_TOKEN` и тот же `TELEGRAM_WEBHOOK_SECRET` в env процесса Next и `npm run bot`):

```bash
# терминал 1
TELEGRAM_WEBHOOK_SECRET=dev-secret npm run dev

# терминал 2 — Mini App всё равно нужен HTTPS URL в APP_URL для кнопки web_app
TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=dev-secret APP_URL=https://... npm run bot
```

Для кнопки Mini App на локалке обычно нужен туннель (ngrok / cloudflared) и `APP_URL=https://....ngrok...`.

## Игры

| Игра    | Выплаты                     |
|---------|-----------------------------|
| Слоты   | пара ×1.5, три ×6–25        |
| Рулетка | цвет/чётность ×2, число ×35 |
| Кости   | low/high ×1.92              |

## Бот для канала

Отдельный бот (свой токен из BotFather) постит в канал только реальные события из базы, игроки показываются анонимным тегом. Личные сообщения боту пересылаются администраторам (`ADMIN_TELEGRAM_IDS`); ответ администратора на пересланное сообщение уходит игроку. О каждом пополнении TON и Stars администраторам приходит уведомление.

| Переменная | Назначение |
|---|---|
| `CHANNEL_BOT_TOKEN` | токен бота канала |
| `CHANNEL_ID` | `@имя_канала` или `-100…`; бот должен быть администратором с правом публикации |
| `CHANNEL_BOT_SECRET` | общий секрет вебхука и вызова `/api/channel-bot/tick` |
| `APP_URL` | публичный https-адрес мини-аппа (картинки подарков в постах) |
| `CHANNEL_APP_LINK` | необязательно: ссылка, открывающая мини-апп, в конце постов |

1. `npm run channel:setup` — вебхук для личных сообщений, команды и проверка прав в канале.
2. `npm run channel:bot` — держит бота в работе (раз в минуту дёргает `/api/channel-bot/tick`), или любой cron-пингер на тот же адрес с заголовком `Authorization: Bearer <CHANNEL_BOT_SECRET>`.

Мини-апп закрыт для всех, кроме операторов, пока не задано `APP_OPEN=1`.

Награды (билеты, розыгрыши, задания) закрыты для игроков, пока не задано `REWARDS_OPEN=1`; операторам они доступны всегда.
