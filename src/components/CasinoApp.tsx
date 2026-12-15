"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { Currency, SessionPlayer } from "@/lib/types";
import { TonDepositPanel } from "@/components/TonDepositPanel";

type GameId = "slots" | "roulette" | "dice";
type TabId = "home" | "play" | "wallet" | "rating" | "invite";
type Payments = {
  stars: boolean;
  ton: boolean;
  demoMode: boolean;
  tonConnect?: boolean;
  tonAddress?: string | null;
};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        initData: string;
        initDataUnsafe?: {
          user?: { first_name?: string; username?: string; photo_url?: string };
        };
        openInvoice?: (url: string, cb?: (status: string) => void) => void;
        HapticFeedback?: { impactOccurred: (style: string) => void };
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
      };
    };
  }
}

const STAKE_STARS = [1, 5, 10, 25, 50];
const STAKE_TON = [0.05, 0.1, 0.25, 0.5, 1];

const LIVE_TILES = [
  { emoji: "🚀", bg: "linear-gradient(145deg,#4fc3f7,#1a6cff)" },
  { emoji: "⭐", bg: "linear-gradient(145deg,#ffd54f,#ff8a00)" },
  { emoji: "🎰", bg: "linear-gradient(145deg,#b388ff,#7c5cff)" },
  { emoji: "🎲", bg: "linear-gradient(145deg,#69f0ae,#00c853)" },
  { emoji: "💎", bg: "linear-gradient(145deg,#80d8ff,#2979ff)" },
  { emoji: "🔥", bg: "linear-gradient(145deg,#ff8a80,#ff1744)" },
  { emoji: "🌙", bg: "linear-gradient(145deg,#ce93d8,#7b1fa2)" },
];

export function CasinoApp() {
  const [player, setPlayer] = useState<SessionPlayer | null>(null);
  const [payments, setPayments] = useState<Payments | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("home");
  const [game, setGame] = useState<GameId>("slots");
  const [currency, setCurrency] = useState<Currency>("stars");
  const [stake, setStake] = useState(5);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState("");
  const [slotsReels, setSlotsReels] = useState(["✦", "★", "◆"]);
  const [spinning, setSpinning] = useState(false);
  const [rouletteNumber, setRouletteNumber] = useState<number | null>(null);
  const [rouletteBet, setRouletteBet] = useState<"red" | "black" | "even" | "odd">("red");
  const [dicePick, setDicePick] = useState<"low" | "high">("high");
  const [diceRoll, setDiceRoll] = useState<number | null>(null);
  const [depositOpen, setDepositOpen] = useState(false);
  const [inTelegram, setInTelegram] = useState(false);

  const stakes = currency === "stars" ? STAKE_STARS : STAKE_TON;

  useEffect(() => {
    let cancelled = false;
    async function waitForTelegram(ms = 1200) {
      const started = Date.now();
      while (Date.now() - started < ms) {
        if (window.Telegram?.WebApp) return window.Telegram.WebApp;
        await new Promise((r) => setTimeout(r, 50));
      }
      return window.Telegram?.WebApp;
    }

    async function boot() {
      try {
        const tg = await waitForTelegram();
        if (tg) {
          if (!cancelled) setInTelegram(true);
          tg.ready();
          tg.expand();
          tg.setHeaderColor?.("#0a0a0c");
          tg.setBackgroundColor?.("#0a0a0c");
        }

        if (tg?.initData) {
          const res = await fetch("/api/auth/telegram", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ initData: tg.initData }),
          });
          if (res.ok) {
            const data = await res.json();
            if (!cancelled) setPlayer(data.player);
          }
        }

        const me = await fetch("/api/me");
        if (me.ok) {
          const data = await me.json();
          if (!cancelled) {
            setPlayer(data.player);
            setPayments(data.payments);
          }
          return;
        }

        const demo = await fetch("/api/auth/demo", { method: "POST" });
        if (demo.ok) {
          const demoData = await demo.json();
          const me2 = await fetch("/api/me");
          const pay = me2.ok ? await me2.json() : null;
          if (!cancelled) {
            setPlayer(demoData.player);
            setPayments(pay?.payments ?? { stars: false, ton: true, demoMode: true });
          }
          return;
        }

        if (!cancelled) {
          setBootError(
            tg?.initData
              ? "Не удалось войти через Telegram"
              : "Откройте Kasino из Telegram-бота",
          );
        }
      } catch (error) {
        if (!cancelled) {
          setBootError(error instanceof Error ? error.message : "Ошибка запуска");
        }
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setStake(currency === "stars" ? 5 : 0.1);
    setStatus("");
  }, [currency]);

  const initials = useMemo(() => {
    const name = player?.displayName || "K";
    return name.slice(0, 1).toUpperCase();
  }, [player]);

  function haptic() {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function openGame(id: GameId) {
    haptic();
    setGame(id);
    setTab("play");
    setStatus("");
  }

  function play() {
    if (!player || pending) return;
    haptic();
    setStatus("");
    startTransition(async () => {
      if (game === "slots") setSpinning(true);
      const body: Record<string, unknown> = { game, currency, stake };
      if (game === "dice") body.pick = dicePick;
      if (game === "roulette") {
        body.betType = rouletteBet === "red" || rouletteBet === "black" ? "color" : "parity";
        body.betValue = rouletteBet;
      }
      const res = await fetch("/api/play", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      setSpinning(false);
      if (!res.ok) {
        setStatus(
          data.error === "insufficient_balance"
            ? "Недостаточно средств"
            : data.error === "rate_limited"
              ? "Слишком быстро — подождите"
              : "Ставка не прошла",
        );
        return;
      }
      setPlayer(data.player);
      if (game === "slots") {
        setSlotsReels(data.result.reels);
        setStatus(
          data.result.payout > 0
            ? `Выигрыш ×${data.result.multiplier}`
            : "Пусто — крутите ещё",
        );
      } else if (game === "roulette") {
        setRouletteNumber(data.result.number);
        const colorRu =
          data.result.color === "red"
            ? "красное"
            : data.result.color === "black"
              ? "чёрное"
              : "зеро";
        setStatus(
          data.result.payout > 0
            ? `${data.result.number} (${colorRu}) · +${formatAmount(data.result.payout, currency)}`
            : `${data.result.number} (${colorRu})`,
        );
      } else {
        setDiceRoll(data.result.roll);
        setStatus(
          data.result.payout > 0
            ? `Кости ${data.result.roll} · +${formatAmount(data.result.payout, currency)}`
            : `Кости ${data.result.roll}`,
        );
      }
    });
  }

  async function syncStarsInvoice(invoiceId: string, amount: number) {
    for (let i = 0; i < 10; i++) {
      const sync = await fetch("/api/wallet/stars/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoiceId }),
      });
      const data = await sync.json();
      if (data.paid || data.alreadyPaid) {
        setPlayer(data.player);
        setStatus(`Зачислено ${amount} ★`);
        return true;
      }
      await new Promise((r) => setTimeout(r, 1200));
      const me = await fetch("/api/me");
      if (me.ok) {
        const fresh = await me.json();
        if (fresh.player?.wallet?.stars != null && player && fresh.player.wallet.stars > player.wallet.stars) {
          setPlayer(fresh.player);
          setStatus(`Зачислено ${amount} ★`);
          return true;
        }
      }
    }
    return false;
  }

  async function deposit(amount: number) {
    if (!player) return;
    if (currency === "ton" && payments?.tonConnect) {
      setStatus("Для TON используйте блок подключения кошелька ниже");
      return;
    }
    haptic();
    const mode =
      currency === "stars" && payments?.stars
        ? "stars_invoice"
        : currency === "ton"
          ? "ton_demo"
          : "demo";
    const res = await fetch("/api/wallet/deposit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currency, amount, mode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(
        data.error === "ton_deposit_unavailable" || data.error === "use_ton_connect"
          ? "Подключите TON-кошелёк ниже"
          : "Пополнение не удалось",
      );
      return;
    }
    if (data.invoiceLink && data.invoiceId) {
      const tg = window.Telegram?.WebApp;
      setStatus("Оплатите Stars в Telegram…");
      if (tg?.openInvoice) {
        tg.openInvoice(data.invoiceLink, async (st) => {
          if (st === "paid") {
            setStatus("Оплата прошла — зачисляем на баланс…");
            const ok = await syncStarsInvoice(data.invoiceId, amount);
            if (!ok) setStatus("Оплата принята. Баланс обновится через несколько секунд.");
          } else if (st === "cancelled") {
            setStatus("Оплата отменена");
          } else if (st === "failed") {
            setStatus("Оплата не удалась");
          }
        });
      } else {
        window.open(data.invoiceLink, "_blank");
        setStatus("Оплатите счёт и вернитесь — зачисление автоматическое");
        void syncStarsInvoice(data.invoiceId, amount);
      }
      setDepositOpen(false);
      return;
    }
    setPlayer(data.player);
    setDepositOpen(false);
    setStatus(`+${formatAmount(amount, currency)}`);
  }

  if (bootError) {
    return (
      <main className="shell flex items-center px-5">
        <p className="text-[#ff6b8a]">{bootError}</p>
      </main>
    );
  }

  if (!player) {
    return (
      <main className="shell flex items-center justify-center">
        <div className="fade-up text-center">
          <p className="font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-wide">
            KASINO
          </p>
          <p className="mt-2 text-sm text-[var(--muted)]">Загружаем стол…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="topbar fade-up">
        <div className="avatar" aria-hidden>
          {initials}
        </div>
        <div className="balance-block">
          <div className="balance-label">Ваш баланс</div>
          <div className="balance-row">
            <span aria-hidden>★</span>
            <span>{formatStars(player.wallet.stars)}</span>
            <span className="text-[var(--muted)] text-sm font-medium">/</span>
            <span className="text-[var(--cyan)] text-sm">{formatTon(player.wallet.ton)} TON</span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-purple px-3 py-2 text-sm"
          onClick={() => {
            setCurrency("ton");
            setDepositOpen(true);
            setTab("wallet");
          }}
        >
          Пополнить
        </button>
      </header>

      {tab === "home" ? (
        <HomeScreen
          onOpenGame={openGame}
          demo={Boolean(player.demo || payments?.demoMode)}
          inTelegram={inTelegram}
        />
      ) : null}

      {tab === "play" ? (
        <section className="fade-up px-4 pb-4">
          <div className="mb-3 flex gap-2">
            {(
              [
                ["slots", "Слоты"],
                ["roulette", "Рулетка"],
                ["dice", "Кости"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`btn flex-1 py-2.5 text-sm ${game === id ? "btn-purple" : "btn-soft"}`}
                onClick={() => {
                  setGame(id);
                  setStatus("");
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="felt-board">
            {game === "slots" ? (
              <div className="flex justify-center gap-3 py-5">
                {slotsReels.map((symbol, i) => (
                  <div
                    key={`${symbol}-${i}-${spinning}`}
                    className={`flex h-24 w-[4.5rem] items-center justify-center rounded-2xl border border-[var(--line)] bg-black/35 text-4xl ${spinning ? "anim-reel" : ""}`}
                    style={{ animationDelay: `${i * 90}ms` }}
                  >
                    {symbol}
                  </div>
                ))}
              </div>
            ) : null}

            {game === "roulette" ? (
              <div className="py-3">
                <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border-2 border-[var(--purple)] bg-black/40 font-[family-name:var(--font-display)] text-4xl font-bold">
                  {rouletteNumber ?? "•"}
                </div>
                <div className="mt-4 grid grid-cols-4 gap-2">
                  {(
                    [
                      ["red", "Красное"],
                      ["black", "Чёрное"],
                      ["even", "Чёт"],
                      ["odd", "Нечет"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`btn px-2 py-2 text-xs ${rouletteBet === id ? "btn-purple" : "btn-soft"}`}
                      onClick={() => setRouletteBet(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {game === "dice" ? (
              <div className="py-3 text-center">
                <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-2xl border border-[var(--line)] bg-black/40 font-[family-name:var(--font-display)] text-5xl">
                  {diceRoll ?? "⚅"}
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    className={`btn flex-1 py-2.5 text-sm ${dicePick === "low" ? "btn-purple" : "btn-soft"}`}
                    onClick={() => setDicePick("low")}
                  >
                    1–3 · ×1.92
                  </button>
                  <button
                    type="button"
                    className={`btn flex-1 py-2.5 text-sm ${dicePick === "high" ? "btn-purple" : "btn-soft"}`}
                    onClick={() => setDicePick("high")}
                  >
                    4–6 · ×1.92
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-4">
            <div className="seg mb-3">
              <button
                type="button"
                className={currency === "stars" ? "active" : ""}
                onClick={() => setCurrency("stars")}
              >
                Stars
              </button>
              <button
                type="button"
                className={currency === "ton" ? "active" : ""}
                onClick={() => setCurrency("ton")}
              >
                TON
              </button>
            </div>
            <p className="mb-2 text-xs uppercase tracking-[0.12em] text-[var(--muted)]">Ставка</p>
            <div className="flex flex-wrap gap-2">
              {stakes.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`btn px-3 py-2 text-sm ${stake === value ? "btn-purple" : "btn-soft"}`}
                  onClick={() => setStake(value)}
                >
                  {currency === "stars" ? `${value} ★` : `${value} TON`}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-purple mt-4 w-full py-3.5 text-base"
              disabled={pending}
              onClick={play}
            >
              {pending ? "Крутим…" : "Сделать ставку"}
            </button>
            {status ? (
              <p className="mt-3 text-center text-sm text-[var(--gold)]" role="status">
                {status}
              </p>
            ) : (
              <p className="mt-3 text-center text-xs text-[var(--muted)]">
                Слоты до ×25 · рулетка ×2 · кости ×1.92
              </p>
            )}
          </div>
        </section>
      ) : null}

      {tab === "wallet" ? (
        <WalletScreen
          payments={payments}
          currency={currency}
          setCurrency={setCurrency}
          onDeposit={(n) => void deposit(n)}
          onTonCredited={(p) => setPlayer(p)}
          onStatus={setStatus}
          status={status}
        />
      ) : null}

      {tab === "rating" ? (
        <Placeholder
          title="Рейтинг"
          text="Таблица лидеров появится здесь — топ по выигрышам за сутки."
        />
      ) : null}

      {tab === "invite" ? (
        <Placeholder
          title="Пригласить"
          text="Реферальная программа скоро. Пока зовите друзей в бота вручную."
        />
      ) : null}

      <nav className="bottom-nav" aria-label="Навигация">
        {(
          [
            ["invite", "👥", "Пригласить"],
            ["wallet", "💼", "Кошелёк"],
            ["home", "🏠", "Главная"],
            ["play", "🎮", "Игры"],
            ["rating", "🏆", "Рейтинг"],
          ] as const
        ).map(([id, ico, label]) => (
          <button
            key={id}
            type="button"
            className={`nav-item ${tab === id ? "active" : ""}`}
            onClick={() => {
              haptic();
              setTab(id);
              if (id === "wallet") setDepositOpen(false);
            }}
          >
            <span className="nav-ico" aria-hidden>
              {ico}
            </span>
            {label}
          </button>
        ))}
      </nav>

      {depositOpen ? (
        <div className="sheet" role="dialog" aria-modal="true">
          <div className="sheet-panel fade-up">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Пополнение</h2>
              <button type="button" className="btn btn-soft px-3 py-1.5 text-sm" onClick={() => setDepositOpen(false)}>
                Закрыть
              </button>
            </div>
            <div className="pay-tabs mb-3">
              <button
                type="button"
                className={`pay-tab ${currency === "ton" ? "active" : ""}`}
                onClick={() => setCurrency("ton")}
              >
                <span className="connect-wallet-diamond" aria-hidden />
                TON
              </button>
              <button
                type="button"
                className={`pay-tab ${currency === "stars" ? "active" : ""}`}
                onClick={() => setCurrency("stars")}
              >
                <span aria-hidden>★</span>
                Stars
              </button>
            </div>
            {currency === "stars" ? (
              <>
                <p className="mb-3 text-sm text-[var(--muted)]">
                  {payments?.stars
                    ? "После оплаты Stars баланс обновится сразу."
                    : "Демо-зачисление Stars."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[10, 50, 100, 250].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      className="btn btn-soft px-3 py-2 text-sm"
                      onClick={() => void deposit(amount)}
                    >
                      +{amount} ★
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <TonDepositPanel
                enabled={Boolean(payments?.tonConnect)}
                onCredited={(p) => {
                  setPlayer(p);
                  setDepositOpen(false);
                }}
                onStatus={setStatus}
              />
            )}
            {status ? (
              <p className="mt-3 text-center text-sm text-[var(--gold)]" role="status">
                {status}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}

function HomeScreen({
  onOpenGame,
  demo,
  inTelegram,
}: {
  onOpenGame: (id: GameId) => void;
  demo: boolean;
  inTelegram: boolean;
}) {
  return (
    <div className="fade-up">
      <div className="flex items-center gap-2 px-4 pb-2">
        <span className="h-2 w-2 rounded-full bg-[var(--green)] shadow-[0_0_8px_#37d67a]" />
        <span className="text-sm font-semibold">Live</span>
        <span className="text-xs text-[var(--muted)]">
          {inTelegram ? "в Telegram" : "превью"}
          {demo ? " · демо" : ""}
        </span>
      </div>

      <div className="live-rail" aria-label="Лента выигрышей">
        {LIVE_TILES.map((tile, i) => (
          <div key={i} className="live-tile" style={{ background: tile.bg }} aria-hidden>
            {tile.emoji}
          </div>
        ))}
      </div>

      <div className="preview-stack">
        <button
          type="button"
          className="preview-card"
          style={{
            background:
              "linear-gradient(120deg, #4fc3f7 0%, #1e88e5 45%, #0d47a1 100%)",
          }}
          onClick={() => onOpenGame("dice")}
        >
          <span className="badge badge-hot">ХИТ</span>
          <div className="preview-title">РАКЕТКА</div>
          <div className="preview-sub">Кости high/low · множитель ×1.92</div>
          <span className="mult-chip" style={{ right: 16, top: 18, animationDelay: "0.2s" }}>
            x1.92
          </span>
          <span className="mult-chip" style={{ right: 88, top: 52, animationDelay: "0.7s" }}>
            x2.00
          </span>
          <span
            className="orb"
            style={{
              right: 14,
              bottom: 8,
              width: 56,
              height: 56,
              background: "radial-gradient(circle at 30% 30%, #fff59d, #ff9100)",
              boxShadow: "0 8px 30px rgba(0,0,0,0.35)",
            }}
            aria-hidden
          />
        </button>

        <button
          type="button"
          className="preview-card"
          style={{
            background: "linear-gradient(105deg, #ffca28 0%, #ff8f00 48%, #2979ff 49%, #1565c0 100%)",
          }}
          onClick={() => onOpenGame("roulette")}
        >
          <span className="badge">PVP HUB</span>
          <div className="preview-title">РУЛЕТКА</div>
          <div className="preview-sub">Цвет и чётность · до ×35 на число</div>
          <div className="absolute bottom-3 right-3 flex -space-x-2">
            {["А", "М", "К"].map((letter, i) => (
              <span
                key={letter}
                className="grid h-8 w-8 place-items-center rounded-full border-2 border-white/40 text-xs font-bold"
                style={{
                  background: i === 1 ? "#7c5cff" : "#263238",
                  animation: `bob 2.6s ease-in-out ${i * 0.25}s infinite`,
                }}
              >
                {letter}
              </span>
            ))}
          </div>
        </button>

        <button
          type="button"
          className="preview-card"
          style={{
            background: "linear-gradient(135deg, #b388ff 0%, #7c5cff 50%, #4527a0 100%)",
          }}
          onClick={() => onOpenGame("slots")}
        >
          <span className="badge badge-new">NEW</span>
          <div className="preview-title">PLAY HUB</div>
          <div className="preview-sub">Слоты · три барабана · джекпот ×25</div>
          <div className="mt-3 flex gap-2">
            {["✦", "★", "7"].map((s, i) => (
              <span
                key={s}
                className="grid h-10 w-10 place-items-center rounded-xl bg-black/25 text-lg"
                style={{ animation: `bob 2.2s ease-in-out ${i * 0.2}s infinite` }}
              >
                {s}
              </span>
            ))}
          </div>
        </button>
      </div>

      <div className="promo-grid">
        <div
          className="promo"
          style={{
            background: "radial-gradient(circle at 70% 20%, rgba(245,200,76,0.25), transparent 50%), #17171d",
          }}
        >
          <div className="text-xs font-bold tracking-widest text-[var(--gold)]">FREE24</div>
          <div className="mt-2 text-2xl" aria-hidden>
            🪙
          </div>
          <p className="mt-2 text-sm text-[var(--muted)]">Ежедневный бонус скоро</p>
          <button type="button" className="btn btn-purple mt-4 w-full py-2 text-sm" disabled>
            FREE
          </button>
        </div>
        <div
          className="promo"
          style={{
            background: "radial-gradient(circle at 30% 20%, rgba(255,107,181,0.28), transparent 55%), #17171d",
          }}
        >
          <div className="text-xs font-bold tracking-widest text-[var(--pink)]">GIFTS</div>
          <div className="mt-2 text-2xl" aria-hidden>
            🎁
          </div>
          <p className="mt-2 text-sm text-[var(--muted)]">Подарки и кейсы — next</p>
          <button type="button" className="btn btn-purple mt-4 w-full py-2 text-sm" disabled>
            FREE
          </button>
        </div>
      </div>
    </div>
  );
}

function WalletScreen({
  payments,
  currency,
  setCurrency,
  onDeposit,
  onTonCredited,
  onStatus,
  status,
}: {
  payments: Payments | null;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  onDeposit: (n: number) => void;
  onTonCredited: (player: SessionPlayer) => void;
  onStatus: (msg: string) => void;
  status: string;
}) {
  return (
    <section className="fade-up px-4 pb-4">
      <h2 className="mb-3 text-xl font-bold">Пополнить</h2>
      <div className="pay-tabs mb-4">
        <button
          type="button"
          className={`pay-tab ${currency === "ton" ? "active" : ""}`}
          onClick={() => setCurrency("ton")}
        >
          <span className="connect-wallet-diamond" aria-hidden />
          TON
        </button>
        <button
          type="button"
          className={`pay-tab ${currency === "stars" ? "active" : ""}`}
          onClick={() => setCurrency("stars")}
        >
          <span aria-hidden>★</span>
          Stars
        </button>
      </div>

      {currency === "stars" ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-card)] p-4">
          <p className="text-sm text-[var(--muted)]">
            {payments?.stars
              ? "Оплата Stars — баланс обновится сразу после подтверждения в Telegram"
              : "Демо-пополнение Stars"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[50, 100, 250, 500, 1000].map((amount) => (
              <button
                key={amount}
                type="button"
                className="btn btn-soft px-3 py-2 text-sm"
                onClick={() => onDeposit(amount)}
              >
                +{amount} ★
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-purple mt-4 w-full py-3.5"
            onClick={() => onDeposit(50)}
          >
            Пополнить Stars
          </button>
        </div>
      ) : payments?.tonConnect || !payments?.demoMode ? (
        <TonDepositPanel
          enabled={Boolean(payments?.tonConnect)}
          onCredited={onTonCredited}
          onStatus={onStatus}
        />
      ) : (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-card)] p-4">
          <p className="text-sm text-[var(--muted)]">Демо-пополнение TON</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[0.5, 1, 2, 5].map((amount) => (
              <button
                key={amount}
                type="button"
                className="btn btn-soft px-3 py-2 text-sm"
                onClick={() => onDeposit(amount)}
              >
                +{amount} TON
              </button>
            ))}
          </div>
        </div>
      )}

      {status ? (
        <p className="mt-3 text-center text-sm text-[var(--gold)]" role="status">
          {status}
        </p>
      ) : null}
    </section>
  );
}

function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <section className="fade-up px-4 py-10 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mx-auto mt-2 max-w-xs text-sm text-[var(--muted)]">{text}</p>
    </section>
  );
}

function formatStars(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

function formatTon(n: number) {
  return n.toLocaleString("ru-RU", { maximumFractionDigits: 4 });
}

function formatAmount(n: number, currency: Currency) {
  return currency === "stars" ? `${formatStars(n)} ★` : `${formatTon(n)} TON`;
}
