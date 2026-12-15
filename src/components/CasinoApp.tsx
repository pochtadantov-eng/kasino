"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Currency, SessionPlayer } from "@/lib/types";
import { TonDepositPanel } from "@/components/TonDepositPanel";
import { LiveWinsRail } from "@/components/LiveWinsRail";
import { RocketPlate } from "@/components/RocketPlate";
import { StarIcon, TonIcon } from "@/components/TonIcon";
import { loadClaimedGifts, type ClaimedGift } from "@/lib/claimedGifts";

type GameId = "slots" | "roulette" | "dice";
type TabId = "home" | "play" | "wallet" | "rating" | "inventory" | "giveaways";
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
      return;
    }
    setPlayer(data.player);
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
            <StarIcon size={15} />
            <span>{formatStars(player.wallet.stars)}</span>
            <span className="text-[var(--muted)] text-sm font-medium">/</span>
            <TonIcon size={15} />
            <span className="text-[var(--cyan)] text-sm">{formatTon(player.wallet.ton)}</span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-purple px-3 py-2 text-sm"
          onClick={() => {
            setCurrency("ton");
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

      {tab === "inventory" ? (
        <InventoryScreen
          player={player}
          initials={initials}
          onPlayerUpdate={(p) => setPlayer(p)}
        />
      ) : null}

      {tab === "giveaways" ? (
        <Placeholder
          title="Розыгрыши"
          text="Скоро: розыгрыши и акции для игроков."
        />
      ) : null}

      <nav className="bottom-nav" aria-label="Навигация">
        {(
          [
            ["inventory", "🎒", "Инвентарь"],
            ["wallet", "💼", "Кошелёк"],
            ["home", "🏠", "Главная"],
            ["rating", "🏆", "Рейтинг"],
            ["giveaways", "🎁", "Розыгрыши"],
          ] as const
        ).map(([id, ico, label]) => (
          <button
            key={id}
            type="button"
            className={`nav-item ${tab === id ? "active" : ""}`}
            onClick={() => {
              haptic();
              setTab(id);
            }}
          >
            <span className="nav-ico" aria-hidden>
              {ico}
            </span>
            {label}
          </button>
        ))}
      </nav>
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
      <LiveWinsRail inTelegram={inTelegram} demo={demo} />

      <div className="preview-stack">
        <RocketPlate onOpenGame={() => onOpenGame("dice")} />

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
          <TonIcon size={14} />
          TON
        </button>
        <button
          type="button"
          className={`pay-tab ${currency === "stars" ? "active" : ""}`}
          onClick={() => setCurrency("stars")}
        >
          <StarIcon size={14} />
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

function InventoryScreen({
  player,
  initials,
  onPlayerUpdate,
}: {
  player: SessionPlayer;
  initials: string;
  onPlayerUpdate: (p: SessionPlayer) => void;
}) {
  const [items, setItems] = useState<ClaimedGift[]>([]);
  const [taps, setTaps] = useState(0);
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const tapTimer = useRef<number | null>(null);

  useEffect(() => {
    setItems(loadClaimedGifts());
    const onStorage = () => setItems(loadClaimedGifts());
    window.addEventListener("storage", onStorage);
    const timer = window.setInterval(() => setItems(loadClaimedGifts()), 1200);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, []);

  function onAvatarTap() {
    if (tapTimer.current) window.clearTimeout(tapTimer.current);
    const next = taps + 1;
    if (next >= 3) {
      setTaps(0);
      setExchangeOpen(true);
      return;
    }
    setTaps(next);
    tapTimer.current = window.setTimeout(() => setTaps(0), 900);
  }

  return (
    <section className="fade-up px-4 py-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="avatar inventory-avatar"
          aria-label="Профиль"
          onClick={onAvatarTap}
        >
          {initials}
        </button>
        <div>
          <h2 className="text-xl font-bold">Инвентарь</h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            {player.displayName || "Игрок"} · ваши предметы
          </p>
        </div>
      </div>

      {exchangeOpen ? (
        <ExchangePanel
          player={player}
          onClose={() => setExchangeOpen(false)}
          onPlayerUpdate={onPlayerUpdate}
        />
      ) : null}

      {items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-[var(--muted)]">Пока пусто</p>
      ) : (
        <div className="inventory-grid mt-4">
          {items.map((g) => (
            <div key={g.id} className="inventory-item">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.imageUrl} alt="" width={64} height={64} />
              <div className="inventory-item-title">
                {g.model} #{g.nftId}
              </div>
              <div className="inventory-item-sub">x{g.multiplier.toFixed(2)}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

type RateInfo = {
  starsPerTon: number;
  tonPerStar: number;
  tonUsd: number;
  starsUsd: number;
  source: string;
};

function ExchangePanel({
  player,
  onClose,
  onPlayerUpdate,
}: {
  player: SessionPlayer;
  onClose: () => void;
  onPlayerUpdate: (p: SessionPlayer) => void;
}) {
  const [mode, setMode] = useState<"ton" | "stars">("ton");
  const [tonInput, setTonInput] = useState("40");
  const [starsInput, setStarsInput] = useState("");
  const [pin, setPin] = useState("");
  const [pinRequired, setPinRequired] = useState(false);
  const [rate, setRate] = useState<RateInfo | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const res = await fetch("/api/rates");
        const data = (await res.json()) as { rate?: RateInfo; pinRequired?: boolean };
        if (!alive) return;
        if (data.rate) setRate(data.rate);
        setPinRequired(Boolean(data.pinRequired));
      } catch {
        if (alive) setStatus("Не удалось загрузить курс");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const starsPerTon = rate?.starsPerTon ?? 50;
  const tonVal = Number(tonInput);
  const starsVal = Number(starsInput);
  const starsFromTon =
    Number.isFinite(tonVal) && tonVal >= 0 ? Math.round(tonVal * starsPerTon) : 0;
  const tonFromStars =
    Number.isFinite(starsVal) && starsVal >= 0 ? starsVal / starsPerTon : 0;

  useEffect(() => {
    if (mode === "ton" && rate) {
      setStarsInput(String(Math.round(Number(tonInput || 0) * rate.starsPerTon)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate]);

  function onTonChange(v: string) {
    setMode("ton");
    setTonInput(v);
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) {
      setStarsInput(String(Math.round(n * starsPerTon)));
    }
  }

  function onStarsChange(v: string) {
    setMode("stars");
    setStarsInput(v);
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0 && starsPerTon > 0) {
      setTonInput((n / starsPerTon).toFixed(4));
    }
  }

  async function apply() {
    const stars = Math.round(Number(starsInput));
    if (!Number.isFinite(stars) || stars < 0) {
      setStatus("Некорректные Stars");
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/wallet/set-balance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          stars,
          pin: pinRequired ? pin : undefined,
        }),
      });
      const data = (await res.json()) as { player?: SessionPlayer; error?: string };
      if (!res.ok || !data.player) {
        setStatus(
          data.error === "bad_pin"
            ? "Неверный PIN"
            : data.error === "admin_pin_required"
              ? "Нужен ADMIN_PIN в секретах"
              : data.error || "Ошибка",
        );
        return;
      }
      onPlayerUpdate(data.player);
      setStatus(`Баланс Stars: ${formatStars(data.player.wallet.stars)}`);
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="exchange-panel mt-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-bold">Обмен · Stars ↔ TON</div>
          <div className="text-[10px] text-[var(--muted)]">
            {rate
              ? `1 TON ≈ ${rate.starsPerTon.toFixed(1)} ★ · источник ${rate.source}`
              : "Загрузка курса…"}
          </div>
        </div>
        <button type="button" className="btn btn-soft px-2 py-1 text-xs" onClick={onClose}>
          Закрыть
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="exchange-field">
          <span>TON</span>
          <input
            inputMode="decimal"
            value={tonInput}
            onChange={(e) => onTonChange(e.target.value)}
            placeholder="40"
          />
        </label>
        <label className="exchange-field">
          <span>Stars</span>
          <input
            inputMode="numeric"
            value={starsInput}
            onChange={(e) => onStarsChange(e.target.value)}
            placeholder="0"
          />
        </label>
      </div>

      <p className="mt-2 text-xs text-[var(--muted)]">
        {mode === "ton"
          ? `${formatTon(Number.isFinite(tonVal) ? tonVal : 0)} TON ≈ ${formatStars(starsFromTon)} ★`
          : `${formatStars(Number.isFinite(starsVal) ? starsVal : 0)} ★ ≈ ${formatTon(tonFromStars)} TON`}
        {rate ? ` · TON $${rate.tonUsd.toFixed(3)} · ★ ≈ $${rate.starsUsd.toFixed(3)}` : ""}
      </p>

      {pinRequired ? (
        <label className="exchange-field mt-2">
          <span>ADMIN PIN</span>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            autoComplete="off"
          />
        </label>
      ) : null}

      <button
        type="button"
        className="btn btn-purple mt-3 w-full py-2.5 text-sm"
        disabled={busy}
        onClick={() => void apply()}
      >
        {busy ? "Сохраняем…" : "Поставить Stars на баланс"}
      </button>
      {status ? (
        <p className="mt-2 text-center text-xs text-[var(--gold)]" role="status">
          {status}
        </p>
      ) : (
        <p className="mt-2 text-center text-[10px] text-[var(--muted)]">
          Курс ориентир: CoinGecko TON + референс Stars (Fragment-like)
        </p>
      )}
    </div>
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
