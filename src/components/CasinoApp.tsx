"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { AdminPlayerRow, Currency, SessionPlayer } from "@/lib/types";
import { TonDepositPanel } from "@/components/TonDepositPanel";
import { CasesScreen } from "@/components/CasesScreen";
import { GiftLottie } from "@/components/GiftLottie";
import { EpicHome } from "@/components/EpicHome";
import { LiveWinsRail } from "@/components/LiveWinsRail";
import { ensureLiveFeedRunning } from "@/lib/liveFeedStore";
import { RocketPlate } from "@/components/RocketPlate";
import { UpgradeEpic } from "@/components/UpgradeEpic";
import { StarIcon, TonIcon } from "@/components/TonIcon";
import {
  loadClaimedGifts,
  syncClaimedGiftsFromServer,
  removeClaimedGift,
  saveClaimedGift,
  type ClaimedGift,
} from "@/lib/claimedGifts";
import { sharpenGiftUrl } from "@/lib/telegramGifts";
import { DEFAULT_ADMIN_LUCK, type AdminLuck, type CaseLuckMode } from "@/lib/adminLuckShared";

type GameId = "slots" | "roulette" | "dice";
type TabId =
  | "home"
  | "hub"
  | "rocket"
  | "play"
  | "wallet"
  | "rating"
  | "inventory"
  | "invite"
  | "rewards"
  | "cases"
  | "upgrade";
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
        BackButton?: {
          show: () => void;
          hide: () => void;
          onClick: (cb: () => void) => void;
          offClick: (cb: () => void) => void;
          isVisible?: boolean;
        };
      };
    };
  }
}

const STAKE_STARS = [1, 5, 10, 25, 50];
const STAKE_TON = [0.05, 0.1, 0.25, 0.5, 1];

export function CasinoApp() {
  const [player, setPlayer] = useState<SessionPlayer | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [payments, setPayments] = useState<Payments | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("home");
  const [game, setGame] = useState<GameId>("slots");
  const [upgradeGift, setUpgradeGift] = useState<ClaimedGift | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [casesReturnTab, setCasesReturnTab] = useState<TabId>("home");
  const [currency, setCurrency] = useState<Currency>("stars");
  const [stake, setStake] = useState(5);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminLuck, setAdminLuck] = useState<AdminLuck>(DEFAULT_ADMIN_LUCK);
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
            setIsAdmin(Boolean(data.isAdmin));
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
            setIsAdmin(Boolean(pay?.isAdmin));
            setPayments(pay?.payments ?? { stars: false, ton: true, demoMode: true });
          }
          return;
        }

        if (!cancelled) {
          setBootError(
            tg?.initData
              ? "Не удалось войти через Telegram"
              : "Откройте Nova Gift из Telegram-бота",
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

  useEffect(() => {
    if (!player) return;
    void syncClaimedGiftsFromServer();
    ensureLiveFeedRunning();
  }, [player?.id]);

  useEffect(() => {
    if (!player) return;
    let cancelled = false;
    async function heartbeat() {
      try {
        const res = await fetch("/api/me");
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          player?: SessionPlayer;
          isAdmin?: boolean;
        };
        if (cancelled || !data.player) return;
        setPlayer(data.player);
        setIsAdmin(Boolean(data.isAdmin));
      } catch {
        /* ignore */
      }
    }
    const timer = window.setInterval(() => void heartbeat(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [player?.id]);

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

  const [returnTab, setReturnTab] = useState<TabId>("home");

  function openPlayHub() {
    haptic();
    setTab("hub");
  }

  function openCases() {
    haptic();
    setCasesReturnTab(tab === "hub" ? "hub" : "home");
    setCaseId(null);
    setTab("cases");
  }

  function openUpgrade(gift?: ClaimedGift | null) {
    haptic();
    setReturnTab(tab === "inventory" || tab === "hub" || tab === "cases" ? tab : "home");
    setUpgradeGift(gift ?? null);
    setTab("upgrade");
  }

  function goHome() {
    haptic();
    setTab("home");
    setUpgradeGift(null);
  }

  function leaveUpgrade() {
    haptic();
    setUpgradeGift(null);
    setTab(returnTab);
  }

  useEffect(() => {
    const back = window.Telegram?.WebApp?.BackButton;
    if (!back) return;

    const onBack = () => {
      if (tab === "upgrade") {
        haptic();
        setUpgradeGift(null);
        setTab(returnTab);
        return;
      }
      if (tab === "cases") {
        haptic();
        if (caseId) {
          setCaseId(null);
        } else {
          setTab(casesReturnTab);
        }
        return;
      }
      if (tab !== "home") {
        haptic();
        setTab("home");
        setUpgradeGift(null);
      }
    };

    back.onClick(onBack);
    if (tab === "home") {
      back.hide();
    } else {
      back.show();
    }

    return () => {
      back.offClick(onBack);
      back.hide();
    };
  }, [tab, returnTab, caseId, casesReturnTab]);

  function onTopbarAvatarTap() {
    if (!isAdmin) return;
    // Hidden entry: only the inventory topbar avatar opens admin.
    if (tab !== "inventory") {
      setAdminOpen(false);
      setTab("inventory");
      return;
    }
    setAdminOpen((open) => !open);
  }

  useEffect(() => {
    if (tab !== "inventory") setAdminOpen(false);
  }, [tab]);

  useEffect(() => {
    if (!isAdmin) {
      setAdminLuck(DEFAULT_ADMIN_LUCK);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/admin/luck");
        if (!res.ok) return;
        const data = (await res.json()) as { luck?: AdminLuck };
        if (!cancelled && data.luck) setAdminLuck(data.luck);
      } catch {
        /* keep defaults */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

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
            Nova Gift
          </p>
          <p className="mt-2 text-sm text-[var(--muted)]">Загружаем…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="topbar fade-up">
        <button
          type="button"
          className="avatar inventory-avatar"
          aria-label="Профиль"
          onClick={onTopbarAvatarTap}
        >
          {initials}
          <span className="avatar-badge" />
        </button>
        <div className="balance-block">
          <div className="balance-label">Ваш баланс</div>
          <div className="balance-row">
            <StarIcon size={18} />
            <span>{formatStars(player.wallet.stars)}</span>
            <TonIcon size={16} />
            <span className="balance-ton">{formatTon(player.wallet.ton)}</span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-topup"
          onClick={() => {
            setCurrency("ton");
            setTab("wallet");
          }}
        >
          <span className="btn-topup-ico" aria-hidden>
            +
          </span>
          Пополнить
        </button>
      </header>

      {tab === "home" ? (
        <HomeScreen
          onOpenRocket={() => setTab("rocket")}
          onOpenGame={openGame}
          onOpenPlayHub={openPlayHub}
          onOpenCases={openCases}
          demo={Boolean(player.demo || payments?.demoMode)}
          inTelegram={inTelegram}
        />
      ) : null}

      {tab === "hub" ? (
        <EpicHome
          onOpenGame={openGame}
          onOpenUpgrade={() => openUpgrade()}
          onOpenCases={openCases}
          demo={Boolean(player.demo || payments?.demoMode)}
          inTelegram={inTelegram}
        />
      ) : null}

      {tab === "rocket" ? (
        <iframe
          title="Ракетка — Nova Flight"
          src="/nova_flight_v4.html"
          sandbox="allow-scripts"
          className="block h-[calc(100dvh-10rem)] w-full border-0"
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

      {tab === "cases" ? (
        <CasesScreen
          selectedId={caseId}
          onSelect={setCaseId}
          player={player}
          onPlayerUpdate={(p) => setPlayer(p)}
          onOpenInventory={() => setTab("inventory")}
          onOpenWallet={() => setTab("wallet")}
          onUpgrade={openUpgrade}
          onStatus={setStatus}
        />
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
          isAdmin={isAdmin}
          adminOpen={adminOpen}
          adminLuck={adminLuck}
          onAdminClose={() => setAdminOpen(false)}
          onAdminLuckChange={setAdminLuck}
          onPlayerUpdate={(p) => setPlayer(p)}
          onUpgrade={openUpgrade}
          onStatus={setStatus}
        />
      ) : null}

      {tab === "upgrade" ? (
        <UpgradeEpic
          initialGift={upgradeGift}
          onOpenInventory={() => {
            setUpgradeGift(null);
            setTab("inventory");
          }}
          onSellGift={async (gift) => {
            const res = await sellGiftOnServer(gift);
            if (!res.ok) {
              setStatus(res.error);
              throw new Error(res.error);
            }
            setPlayer(res.player);
            setStatus(`Продано за ${res.amount.toFixed(2)} TON`);
            setUpgradeGift(null);
          }}
        />
      ) : null}

      {tab === "invite" ? (
        <Placeholder
          title="Пригласить"
          text="Скоро: реферальная ссылка и бонусы за друзей."
        />
      ) : null}

      {tab === "rewards" ? (
        <Placeholder
          title="Награды"
          text="Скоро: ежедневные награды и задания."
        />
      ) : null}

      <nav className="bottom-nav" aria-label="Навигация">
        {(
          [
            ["inventory", "inventory", "Инвентарь"],
            ["invite", "invite", "Пригласить"],
            ["home", "home", "Главная"],
            ["rating", "rating", "Рейтинг"],
            ["rewards", "rewards", "Награды"],
          ] as const
        ).map(([id, icon, label]) => (
          <button
            key={id}
            type="button"
            className={`nav-item ${
              tab === id ||
              (id === "home" && (tab === "rocket" || tab === "play" ||
                  tab === "hub" ||
                  tab === "cases" ||
                  tab === "upgrade" ||
                  tab === "wallet"))
                ? "active"
                : ""
            }`}
            onClick={() => {
              haptic();
              setTab(id);
            }}
          >
            <span className="nav-ico" aria-hidden>
              <NavIcon name={icon} />
            </span>
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}

function NavIcon({ name }: { name: "inventory" | "invite" | "home" | "rating" | "rewards" }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (name === "inventory") {
    return (
      <svg {...common}>
        <path d="M7 9.5h10v9.2a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9.5Z" />
        <path d="M9 9.5V7.8A3 3 0 0 1 12 4.8a3 3 0 0 1 3 3v1.7" />
        <path d="M10.2 13.2h3.6" />
      </svg>
    );
  }
  if (name === "invite") {
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
        <circle cx="17" cy="9" r="2.4" />
        <path d="M14.8 19c.4-2.2 1.8-3.5 3.7-3.5 1 0 1.9.4 2.5 1.1" />
      </svg>
    );
  }
  if (name === "home") {
    return (
      <svg {...common}>
        <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5.2v-5.2h-3.6V21H5a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
    );
  }
  if (name === "rating") {
    return (
      <svg {...common}>
        <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
        <path d="M7 6H5.2A2.2 2.2 0 0 0 3 8.2c0 2.2 1.6 3.8 4 3.8M17 6h1.8A2.2 2.2 0 0 1 21 8.2c0 2.2-1.6 3.8-4 3.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="4" y="9" width="16" height="11" rx="2" />
      <path d="M4 13h16M12 9v11M9.2 9C9.2 6.8 10.4 5.5 12 5.5S14.8 6.8 14.8 9" />
    </svg>
  );
}

function HomeScreen({
  onOpenRocket,
  onOpenGame,
  onOpenPlayHub,
  onOpenCases,
  demo,
  inTelegram,
}: {
  onOpenGame: (id: GameId) => void;
  onOpenRocket: () => void;
  onOpenPlayHub: () => void;
  onOpenCases: () => void;
  demo: boolean;
  inTelegram: boolean;
}) {
  return (
    <div className="fade-up">
      <LiveWinsRail inTelegram={inTelegram} demo={demo} />

      <div className="preview-stack">
        <RocketPlate onOpenGame={onOpenRocket} />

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
          onClick={onOpenPlayHub}
        >
          <span className="badge badge-new">NEW</span>
          <div className="preview-title">PLAY HUB</div>
          <div className="preview-sub">Улучшение · Race · Mines · Spins · Plinko</div>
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
            background:
              "radial-gradient(circle at 70% 20%, rgba(245,200,76,0.25), transparent 50%), #17171d",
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
            background:
              "radial-gradient(circle at 30% 20%, rgba(255,107,181,0.28), transparent 55%), #17171d",
          }}
        >
          <div className="text-xs font-bold tracking-widest text-[var(--pink)]">GIFTS</div>
          <div className="mt-2 text-2xl" aria-hidden>
            🎁
          </div>
          <p className="mt-2 text-sm text-[var(--muted)]">Кейсы с подарками от 1 TON</p>
          <button
            type="button"
            className="btn btn-purple mt-4 w-full py-2 text-sm"
            onClick={onOpenCases}
          >
            Открыть
          </button>
        </div>
      </div>
    </div>
  );
}

function giftSellPrice(gift: ClaimedGift, floors?: Record<string, number>): number {
  const floor = floors?.[gift.slug.toLowerCase()];
  if (typeof floor === "number" && floor > 0) return Math.round(floor * 100) / 100;
  return Math.round(gift.multiplier * 10 * 100) / 100;
}

async function sellGiftOnServer(
  gift: ClaimedGift,
): Promise<
  | { ok: true; player: SessionPlayer; amount: number }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch("/api/gifts/sell", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ giftId: gift.id }),
    });
    const data = (await res.json()) as {
      player?: SessionPlayer;
      amount?: number;
      error?: string;
    };
    if (!res.ok || !data.player || !(typeof data.amount === "number" && data.amount > 0)) {
      return {
        ok: false,
        error:
          data.error === "rate_limited"
            ? "Слишком часто, подождите"
            : data.error === "not_sellable"
              ? "Этот подарок нельзя продать"
              : data.error === "gift_not_found"
                ? "Подарок не найден"
                : data.error || "Не удалось продать",
      };
    }
    return { ok: true, player: data.player, amount: data.amount };
  } catch {
    return { ok: false, error: "Сеть недоступна" };
  }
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
  isAdmin,
  adminOpen,
  adminLuck,
  onAdminClose,
  onAdminLuckChange,
  onPlayerUpdate,
  onUpgrade,
  onStatus,
}: {
  player: SessionPlayer;
  isAdmin: boolean;
  adminOpen: boolean;
  adminLuck: AdminLuck;
  onAdminClose: () => void;
  onAdminLuckChange: (luck: AdminLuck) => void;
  onPlayerUpdate: (p: SessionPlayer) => void;
  onUpgrade: (gift: ClaimedGift) => void;
  onStatus: (msg: string) => void;
}) {
  const [items, setItems] = useState<ClaimedGift[]>([]);
  const [floors, setFloors] = useState<Record<string, number>>({});
  const [floorSource, setFloorSource] = useState<string>("");
  const [flash, setFlash] = useState("");
  const [sellBusy, setSellBusy] = useState(false);
  const [sheet, setSheet] = useState<null | { kind: "sell" | "withdraw"; gift?: ClaimedGift }>(null);

  useEffect(() => {
    function withSharpArt(list: ClaimedGift[]) {
      return list.map((g) => ({ ...g, imageUrl: sharpenGiftUrl(g.imageUrl, "large") }));
    }
    setItems(withSharpArt(loadClaimedGifts()));
    void syncClaimedGiftsFromServer().then((fresh) => {
      if (fresh) setItems(withSharpArt(fresh));
    });
    const onStorage = () => setItems(withSharpArt(loadClaimedGifts()));
    window.addEventListener("storage", onStorage);
    const timer = window.setInterval(() => setItems(withSharpArt(loadClaimedGifts())), 1200);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadFloors() {
      try {
        const res = await fetch("/api/gifts/floors");
        if (!res.ok) return;
        const data = (await res.json()) as {
          floors?: Record<string, number>;
          source?: string;
        };
        if (cancelled || !data.floors) return;
        setFloors(data.floors);
        setFloorSource(data.source === "portals" ? "Portals" : data.source || "");
      } catch {
        /* keep fallback prices */
      }
    }
    void loadFloors();
    const timer = window.setInterval(() => void loadFloors(), 5 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  function flashMsg(msg: string) {
    setFlash(msg);
    onStatus(msg);
    window.setTimeout(() => setFlash(""), 3200);
  }

  function priceOf(gift: ClaimedGift) {
    return giftSellPrice(gift, floors);
  }

  async function confirmSell(gift: ClaimedGift) {
    if (sellBusy) return;
    setSellBusy(true);
    try {
      const res = await sellGiftOnServer(gift);
      if (!res.ok) {
        flashMsg(res.error);
        return;
      }
      const next = removeClaimedGift(gift.id);
      setItems(next);
      setSheet(null);
      onPlayerUpdate(res.player);
      flashMsg(`Продано за ${res.amount.toFixed(2)} TON`);
    } finally {
      setSellBusy(false);
    }
  }

  return (
    <section className="fade-up px-4 pb-4 pt-1">
      <h2 className="section-title">Ваши подарки</h2>
      {floorSource ? (
        <p className="mb-2 text-[11px] text-[var(--muted)]">
          Цены · floor {floorSource} (TON)
        </p>
      ) : null}

      <div className="inventory-tip">
        <div className="inventory-tip-copy">
          <p>
            Отправьте свои подарки в <strong>@giftbackpack</strong>
          </p>
          <p className="inventory-tip-sub">
            Для пополнения баланса, улучшения, крафта или PvP игр
          </p>
        </div>
        <button
          type="button"
          className="btn btn-tip-send"
          onClick={() => {
            setSheet({ kind: "withdraw" });
          }}
        >
          Отправить
        </button>
      </div>

      {adminOpen && isAdmin ? (
        <AdminPanel
          player={player}
          luck={adminLuck}
          onClose={onAdminClose}
          onLuckChange={onAdminLuckChange}
          onPlayerUpdate={onPlayerUpdate}
        />
      ) : null}

      {items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-[var(--muted)]">Пока пусто</p>
      ) : (
        <div className="gift-card-list mt-3">
          {items.map((g) => {
            const price = priceOf(g);
            return (
              <article key={g.id} className="gift-card">
                <div className="gift-card-media">
                  <GiftLottie slug={g.slug} nftId={g.nftId} imageUrl={g.imageUrl} />
                  <span className="gift-card-price">
                    {price.toFixed(2)} <TonIcon size={12} />
                  </span>
                </div>
                <div className="gift-card-body">
                  <span className="gift-card-backdrop">
                    <span className="gift-card-dot" aria-hidden />
                    {g.model}
                  </span>
                  <h3 className="gift-card-name">{g.name}</h3>

                  <button
                    type="button"
                    className="btn gift-btn gift-btn-withdraw"
                    onClick={() => setSheet({ kind: "withdraw", gift: g })}
                  >
                    <span aria-hidden>↗</span> Вывести
                  </button>
                  <button
                    type="button"
                    className="btn gift-btn gift-btn-sell"
                    onClick={() => setSheet({ kind: "sell", gift: g })}
                  >
                    Продать {price.toFixed(2)} <TonIcon size={11} />
                  </button>
                  <button
                    type="button"
                    className="btn gift-btn gift-btn-upgrade"
                    onClick={() => onUpgrade(g)}
                  >
                    Улучшить
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {flash ? (
        <div className="inventory-toast" role="status">
          {flash}
        </div>
      ) : null}

      {sheet?.kind === "sell" && sheet.gift ? (
        <div className="inv-sheet-backdrop" onClick={() => setSheet(null)}>
          <div
            className="inv-sheet"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="inv-sheet-title">Продать подарок</h3>
            <p className="inv-sheet-text">
              {sheet.gift.name} · {sheet.gift.model}
              <br />
              Получите {priceOf(sheet.gift).toFixed(2)} TON на баланс
              {floorSource ? (
                <>
                  <br />
                  <span className="text-[11px]">Floor {floorSource}</span>
                </>
              ) : null}
            </p>
            <button
              type="button"
              className="btn gift-btn gift-btn-sell w-full"
              disabled={sellBusy}
              onClick={() => void confirmSell(sheet.gift!)}
            >
              {sellBusy ? "Продаём…" : "Подтвердить продажу"}
            </button>
            <button
              type="button"
              className="btn btn-soft mt-2 w-full py-2.5"
              disabled={sellBusy}
              onClick={() => setSheet(null)}
            >
              Отмена
            </button>
          </div>
        </div>
      ) : null}

      {sheet?.kind === "withdraw" ? (
        <div className="inv-modal-backdrop" onClick={() => setSheet(null)}>
          <div
            className="inv-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inv-withdraw-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="inv-modal-close"
              aria-label="Закрыть"
              onClick={() => setSheet(null)}
            >
              ×
            </button>
            <h3 id="inv-withdraw-title" className="inv-modal-title">
              Вывести подарок
            </h3>
            <p className="inv-modal-text">
              {sheet.gift ? (
                <>
                  {sheet.gift.name} #{sheet.gift.nftId}
                  <br />
                </>
              ) : null}
              Отправьте NFT в <strong>@giftbackpack</strong>
            </p>
            <div className="inv-modal-actions">
              <a
                className="btn gift-btn gift-btn-withdraw w-full"
                href="https://t.me/giftbackpack"
                target="_blank"
                rel="noreferrer"
              >
                Отправить на вывод
              </a>
              <button
                type="button"
                className="btn btn-soft w-full py-2.5"
                onClick={() => setSheet(null)}
              >
                В инвентарь
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function AdminPanel({
  player,
  luck,
  onClose,
  onLuckChange,
  onPlayerUpdate,
}: {
  player: SessionPlayer;
  luck: AdminLuck;
  onClose: () => void;
  onLuckChange: (luck: AdminLuck) => void;
  onPlayerUpdate: (p: SessionPlayer) => void;
}) {
  const [users, setUsers] = useState<AdminPlayerRow[]>([]);
  const [selectedId, setSelectedId] = useState(player.id);
  const [starsInput, setStarsInput] = useState(String(Math.round(player.wallet.stars)));
  const [tonInput, setTonInput] = useState(String(player.wallet.ton));
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [luckBusy, setLuckBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const selected = users.find((u) => u.id === selectedId) ?? null;

  async function saveLuck(patch: Partial<AdminLuck>) {
    const next: AdminLuck = {
      upgradeForceWin:
        typeof patch.upgradeForceWin === "boolean" ? patch.upgradeForceWin : luck.upgradeForceWin,
      caseMode: (patch.caseMode as CaseLuckMode | undefined) ?? luck.caseMode,
      gamesForceWin:
        typeof patch.gamesForceWin === "boolean" ? patch.gamesForceWin : luck.gamesForceWin,
    };
    onLuckChange(next);
    setLuckBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/admin/luck", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = (await res.json()) as { luck?: AdminLuck; error?: string };
      if (!res.ok || !data.luck) {
        onLuckChange(luck);
        setStatus(data.error === "forbidden" ? "Нет доступа" : data.error || "Ошибка удачи");
        return;
      }
      onLuckChange(data.luck);
      setStatus("Удача сохранена");
    } catch {
      onLuckChange(luck);
      setStatus("Сеть недоступна");
    } finally {
      setLuckBusy(false);
    }
  }

  async function loadUsers(opts?: { seedInputs?: boolean }) {
    if (opts?.seedInputs) setLoading(true);
    try {
      const res = await fetch("/api/admin/players");
      const data = (await res.json()) as { players?: AdminPlayerRow[]; error?: string };
      if (!res.ok || !data.players) {
        setStatus(data.error === "forbidden" ? "Нет доступа" : data.error || "Ошибка списка");
        return;
      }
      setUsers(data.players);
      if (opts?.seedInputs) {
        const next =
          data.players.find((u) => u.id === selectedId) ??
          data.players.find((u) => u.id === player.id) ??
          data.players[0];
        if (next) {
          setSelectedId(next.id);
          setStarsInput(String(Math.round(next.stars)));
          setTonInput(String(next.ton));
        }
      }
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      if (opts?.seedInputs) setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers({ seedInputs: true });
    const timer = window.setInterval(() => void loadUsers(), 20_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectUser(row: AdminPlayerRow) {
    setSelectedId(row.id);
    setStarsInput(String(Math.round(row.stars)));
    setTonInput(String(row.ton));
    setStatus("");
  }

  async function saveBalance() {
    const stars = Math.round(Number(starsInput));
    const ton = Number(tonInput);
    if (!Number.isFinite(stars) || stars < 0) {
      setStatus("Некорректные Stars");
      return;
    }
    if (!Number.isFinite(ton) || ton < 0) {
      setStatus("Некорректный TON");
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/wallet/set-balance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId: selectedId, stars, ton }),
      });
      const data = (await res.json()) as {
        player?: SessionPlayer;
        self?: boolean;
        error?: string;
      };
      if (!res.ok || !data.player) {
        setStatus(
          data.error === "forbidden"
            ? "Нет доступа"
            : data.error === "player_not_found"
              ? "Игрок не найден"
              : data.error || "Ошибка",
        );
        return;
      }
      if (data.self) onPlayerUpdate(data.player);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === selectedId
            ? { ...u, stars: data.player!.wallet.stars, ton: data.player!.wallet.ton }
            : u,
        ),
      );
      setStatus(
        `Сохранено: ${formatStars(data.player.wallet.stars)} ★ · ${formatTon(data.player.wallet.ton)} TON`,
      );
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      setBusy(false);
    }
  }

  const onlineCount = users.filter((u) => u.online).length;

  return (
    <div className="exchange-panel admin-panel mt-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-bold">Админ · панель</div>
          <div className="text-[10px] text-[var(--muted)]">
            {loading
              ? "Загрузка…"
              : `${users.length} в базе · ${onlineCount} онлайн`}
          </div>
        </div>
        <button type="button" className="btn btn-soft px-2 py-1 text-xs" onClick={onClose}>
          Закрыть
        </button>
      </div>

      <div className="admin-luck mt-3">
        <div className="text-xs font-semibold">Моя удача</div>
        <p className="mt-1 text-[10px] text-[var(--muted)]">
          Только для вашего аккаунта. Остальные игроки играют по честным шансам.
        </p>
        <label className="admin-luck-row">
          <span>Апгрейд · всегда выигрыш</span>
          <input
            type="checkbox"
            checked={luck.upgradeForceWin}
            disabled={luckBusy}
            onChange={(e) => void saveLuck({ upgradeForceWin: e.target.checked })}
          />
        </label>
        <label className="admin-luck-row">
          <span>Слоты / рулетка / кости · всегда плюс</span>
          <input
            type="checkbox"
            checked={luck.gamesForceWin}
            disabled={luckBusy}
            onChange={(e) => void saveLuck({ gamesForceWin: e.target.checked })}
          />
        </label>
        <div className="admin-luck-cases">
          <span className="admin-luck-cases-label">Кейсы</span>
          <div className="admin-luck-chips">
            {(
              [
                { id: "fair" as const, label: "Честно" },
                { id: "always_win" as const, label: "Всегда плюс" },
                { id: "best_gift" as const, label: "Топ-подарок" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`admin-luck-chip ${luck.caseMode === opt.id ? "is-active" : ""}`}
                disabled={luckBusy}
                onClick={() => void saveLuck({ caseMode: opt.id })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="admin-user-list mt-3">
        {users.length === 0 && !loading ? (
          <p className="px-2 py-4 text-center text-xs text-[var(--muted)]">Пока никого нет</p>
        ) : (
          users.map((u) => {
            const active = u.id === selectedId;
            const label = u.username ? `@${u.username}` : u.displayName;
            return (
              <button
                key={u.id}
                type="button"
                className={`admin-user-row ${active ? "is-active" : ""}`}
                onClick={() => selectUser(u)}
              >
                <span className={`admin-online-dot ${u.online ? "is-on" : ""}`} aria-hidden />
                <span className="admin-user-meta">
                  <span className="admin-user-name">{label}</span>
                  <span className="admin-user-sub">
                    {u.online ? "в сети" : "не в сети"}
                    {u.telegramId != null ? ` · ${u.telegramId}` : " · demo"}
                  </span>
                </span>
                <span className="admin-user-bal">
                  {formatStars(u.stars)} ★
                  <br />
                  {formatTon(u.ton)} TON
                </span>
              </button>
            );
          })
        )}
      </div>

      {selected ? (
        <div className="mt-3 border-t border-white/10 pt-3">
          <div className="text-xs font-semibold">
            Баланс · {selected.username ? `@${selected.username}` : selected.displayName}
            {selected.id === player.id ? " (вы)" : ""}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="exchange-field">
              <span>Stars</span>
              <input
                inputMode="numeric"
                value={starsInput}
                onChange={(e) => setStarsInput(e.target.value)}
              />
            </label>
            <label className="exchange-field">
              <span>TON</span>
              <input
                inputMode="decimal"
                value={tonInput}
                onChange={(e) => setTonInput(e.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            className="btn btn-purple mt-3 w-full py-2.5 text-sm"
            disabled={busy || loading}
            onClick={() => void saveBalance()}
          >
            {busy ? "Сохраняем…" : "Сохранить баланс"}
          </button>
          <p className="mt-2 text-center text-[10px] text-[var(--muted)]">
            Баланс пишется в базу и остаётся после выхода из мини-приложения
          </p>
        </div>
      ) : null}

      {status ? (
        <p className="mt-2 text-center text-xs text-[var(--gold)]" role="status">
          {status}
        </p>
      ) : null}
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
