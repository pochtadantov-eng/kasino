"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import type { AdminPlayerRow, Currency, SessionPlayer } from "@/lib/types";
import { WalletScreen } from "@/components/WalletScreen";
import { CasesScreen } from "@/components/CasesScreen";
import { GiftLottie } from "@/components/GiftLottie";
import { EpicHome } from "@/components/EpicHome";
import { LiveWinsRail } from "@/components/LiveWinsRail";
import { ensureLiveFeedRunning } from "@/lib/liveFeedStore";
import { RocketPlate } from "@/components/RocketPlate";
import { LockIcon } from "@/components/ClosedMark";
import { FREE_CASE } from "@/lib/cases";
import { prefetchScreens } from "@/lib/screenData";
import { CLOSED } from "@/lib/closedGames";
import { sellPayout } from "@/lib/sellRate";
import { RoulettePlate } from "@/components/RoulettePlate";
import { PromoCards } from "@/components/PromoCards";
import { PlayHubPlate } from "@/components/PlayHubPlate";
import { AccountSheet } from "@/components/AccountSheet";
import { ProfileScreen } from "@/components/ProfileScreen";
import { RewardsScreen } from "@/components/RewardsScreen";
import { AdminReferrals } from "@/components/AdminReferrals";
import { InviteScreen } from "@/components/InviteScreen";
import { RatingScreen } from "@/components/RatingScreen";
import { AdminWithdrawals, SupportNote } from "@/components/Withdrawals";
import { formatWait, type Withdrawal } from "@/lib/withdrawTime";
import { UpgradeEpic } from "@/components/UpgradeEpic";
import { TonIcon } from "@/components/TonIcon";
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
  | "upgrade"
  | "admin"
  | "profile";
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
        openTelegramLink?: (url: string) => void;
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

const STAKE_TON = [0.05, 0.1, 0.25, 0.5, 1];

export function CasinoApp() {
  const [player, setPlayer] = useState<SessionPlayer | null>(null);
  const caseRolling = useRef(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [payments, setPayments] = useState<Payments | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [closed, setClosed] = useState<"closed" | "blocked" | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  const [tab, setTab] = useState<TabId>("home");
  const [game, setGame] = useState<GameId>("slots");
  const [upgradeGift, setUpgradeGift] = useState<ClaimedGift | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [casesReturnTab, setCasesReturnTab] = useState<TabId>("home");
  const [currency, setCurrency] = useState<Currency>("ton");
  const [stake, setStake] = useState(0.1);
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
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setSplashDone(true), 2600);
    return () => window.clearTimeout(t);
  }, []);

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
          if (!cancelled) setPhotoUrl(tg.initDataUnsafe?.user?.photo_url ?? null);
        }

        if (tg?.initData) {
          const res = await fetch("/api/auth/telegram", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ initData: tg.initData }),
          });
          if (res.status === 403) {
            const body = (await res.json().catch(() => null)) as { error?: string } | null;
            if (body?.error === "closed" || body?.error === "blocked") {
              if (!cancelled) setClosed(body.error);
              return;
            }
          }
          if (res.ok) {
            const data = await res.json();
            if (!cancelled) setPlayer(data.player);
          }
        }

        const me = await fetch("/api/me");
        if (me.status === 403) {
          const body = (await me.clone().json().catch(() => null)) as { error?: string } | null;
          if (body?.error === "closed" || body?.error === "blocked") {
            if (!cancelled) setClosed(body.error);
            return;
          }
        }
        if (me.ok) {
          const data = await me.json();
          if (!cancelled) {
            setPlayer(data.player);
            setIsAdmin(Boolean(data.isAdmin));
            setRewardsOpen(Boolean(data.rewardsOpen));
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
            setPlayer(pay?.player ?? demoData.player);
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
    setStatus("");
  }, [currency]);

  useEffect(() => {
    if (!player) return;
    void syncClaimedGiftsFromServer();
    prefetchScreens();
    ensureLiveFeedRunning();
  }, [player?.id]);

  useEffect(() => {
    if (!player) return;
    let cancelled = false;
    async function heartbeat() {
      try {
        const res = await fetch("/api/me");
        if (res.status === 403 && !cancelled) {
          const b = (await res.json().catch(() => null)) as { error?: string } | null;
          if (b?.error === "closed" || b?.error === "blocked") setClosed(b.error);
          return;
        }
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          player?: SessionPlayer;
          isAdmin?: boolean;
        };
        // a rolling case shows its own balance until it lands
        if (cancelled || !data.player || caseRolling.current) return;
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

  function openGame(id: GameId) {
    setGame(id);
    setTab("play");
    setStatus("");
  }

  const [returnTab, setReturnTab] = useState<TabId>("home");

  /** For Telegram's own back button; the app's buttons vibrate through TapFeedback. */
  function haptic() {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function openPlayHub() {
    setTab("hub");
  }

  function openCases() {
    setCasesReturnTab(tab === "hub" ? "hub" : "home");
    setCaseId(null);
    setTab("cases");
  }

  function openFreeCase() {
    openCases();
    setCaseId(FREE_CASE.id);
  }

  function openUpgrade(gift?: ClaimedGift | null) {
    setReturnTab(tab === "inventory" || tab === "hub" || tab === "cases" ? tab : "home");
    setUpgradeGift(gift ?? null);
    setTab("upgrade");
  }

  function goHome() {
    setTab("home");
    setUpgradeGift(null);
  }

  function leaveUpgrade() {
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
    // the admin screen is reached from inside the profile, for operators only
    setTab(tab === "profile" ? "home" : "profile");
  }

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
    setStatus("");
    startTransition(async () => {
      if (game === "slots") setSpinning(true);
      const body: Record<string, unknown> = { game, currency: "ton", stake };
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
            ? `${data.result.number} (${colorRu}) · +${formatTon(data.result.payout)} TON`
            : `${data.result.number} (${colorRu})`,
        );
      } else {
        setDiceRoll(data.result.roll);
        setStatus(
          data.result.payout > 0
            ? `Кости ${data.result.roll} · +${formatTon(data.result.payout)} TON`
            : `Кости ${data.result.roll}`,
        );
      }
    });
  }

  /** Says how much TON the Stars became; false while the balance hasn't grown yet. */
  function showStarsCredit(updated: SessionPlayer, stars: number) {
    const added = updated.wallet.ton - (player?.wallet.ton ?? 0);
    if (added <= 0) return false;
    setPlayer(updated);
    setStatus(`Зачислено ${formatTon(added)} TON за ${stars} ★`);
    return true;
  }

  async function syncStarsInvoice(invoiceId: string, amount: number) {
    for (let i = 0; i < 10; i++) {
      const sync = await fetch("/api/wallet/stars/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoiceId }),
      });
      const data = await sync.json();
      if ((data.paid || data.alreadyPaid) && showStarsCredit(data.player, amount)) return true;
      await new Promise((r) => setTimeout(r, 1200));
      const me = await fetch("/api/me");
      if (me.ok) {
        const fresh = await me.json();
        if (fresh.player && showStarsCredit(fresh.player, amount)) return true;
      }
    }
    return false;
  }

  // A transfer can confirm after the payment screen is gone (or the wallet app
  // reloaded the mini app), so pending deposits are re-checked on open and return.
  const tonPlayerId = payments?.tonConnect ? player?.id : undefined;
  useEffect(() => {
    if (!tonPlayerId) return;
    const sync = async () => {
      if (document.visibilityState !== "visible") return;
      const res = await fetch("/api/wallet/ton/sync", { method: "POST" }).catch(() => null);
      const data = res?.ok ? await res.json() : null;
      if (data?.player) {
        setPlayer(data.player);
        setStatus(`Зачислено ${formatTon(data.credited)} TON`);
      }
    };
    void sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [tonPlayerId]);

  /** Stars top-up; TON and USDT go through the wallet panel. */
  async function deposit(amount: number) {
    if (!player) return;
    const res = await fetch("/api/wallet/deposit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        currency: "stars",
        amount,
        mode: payments?.stars ? "stars_invoice" : "demo",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus("Пополнение не удалось");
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
            if (!ok) setStatus("Оплата принята. TON зачислятся через несколько секунд.");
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
    showStarsCredit(data.player, amount);
  }

  if (closed) {
    return (
      <main className="shell flex items-center justify-center">
        <div className="fade-up px-6 text-center">
          <p className="font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-wide">
            Nova Gift
          </p>
          <p className="mt-3 text-base font-semibold">
            {closed === "blocked" ? "Доступ ограничен" : "Мини-приложение временно закрыто"}
          </p>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {closed === "blocked"
              ? "Ваш аккаунт заблокирован."
              : "Мы скоро вернёмся. Попробуйте открыть позже."}
          </p>
        </div>
      </main>
    );
  }

  if (bootError) {
    return (
      <main className="shell flex items-center px-5">
        <p className="text-[#ff6b8a]">{bootError}</p>
      </main>
    );
  }

  if (!player || !splashDone) {
    return <Splash out={false} />;
  }

  return (
    <main className={`shell${tab === "upgrade" ? " is-fit" : ""}`}>
      <header className="topbar fade-up">
        <button
          type="button"
          className="avatar inventory-avatar"
          aria-label="Профиль"
          onClick={onTopbarAvatarTap}
        >
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt="" className="avatar-photo" onError={() => setPhotoUrl(null)} />
          ) : (
            initials
          )}
          <span className="avatar-badge" />
        </button>
        <div className="balance-block">
          <div className="balance-label">Ваш баланс</div>
          <div className="balance-row">
            <TonIcon size={24} />
            <span className="balance-ton">{formatBalance(player.wallet.ton)}</span>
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
          onOpenFree={openFreeCase}
          demo={Boolean(player.demo || payments?.demoMode || isAdmin)}
          inTelegram={inTelegram}
        />
      ) : null}

      {tab === "hub" ? (
        <EpicHome
          onOpenGame={openGame}
          onOpenUpgrade={() => openUpgrade()}
          onOpenCases={openCases}
          demo={Boolean(player.demo || payments?.demoMode || isAdmin)}
          inTelegram={inTelegram}
        />
      ) : null}

      {tab === "rocket" && !CLOSED.rocket ? (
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
                disabled={CLOSED[id]}
                onClick={() => {
                  setGame(id);
                  setStatus("");
                }}
              >
                {CLOSED[id] ? (
                  <span className="inline-flex items-center justify-center gap-1 opacity-50">
                    <LockIcon />
                    {label}
                  </span>
                ) : (
                  label
                )}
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
            <p className="mb-2 text-xs uppercase tracking-[0.12em] text-[var(--muted)]">Ставка</p>
            <div className="flex flex-wrap gap-2">
              {STAKE_TON.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`btn px-3 py-2 text-sm ${stake === value ? "btn-purple" : "btn-soft"}`}
                  onClick={() => setStake(value)}
                >
                  {value} TON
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
          onRolling={(rolling) => {
            caseRolling.current = rolling;
          }}
          onOpenInventory={() => setTab("inventory")}
          onOpenWallet={() => setTab("wallet")}
          onUpgrade={openUpgrade}
          onStatus={setStatus}
        />
      ) : null}

      {tab === "wallet" ? (
        <WalletScreen
          starsLive={Boolean(payments?.stars)}
          currency={currency}
          setCurrency={setCurrency}
          onDeposit={(n) => void deposit(n)}
          onTonCredited={(p) => setPlayer(p)}
          onStatus={setStatus}
          status={status}
        />
      ) : null}

      {tab === "rating" ? <RatingScreen /> : null}

      {tab === "inventory" ? (
        <InventoryScreen
          player={player}
          onPlayerUpdate={(p) => setPlayer(p)}
          onUpgrade={openUpgrade}
          onStatus={setStatus}
        />
      ) : null}

      {tab === "admin" && isAdmin ? (
        <AdminPanel
          player={player}
          luck={adminLuck}
          onClose={goHome}
          onLuckChange={setAdminLuck}
          onPlayerUpdate={(p) => setPlayer(p)}
        />
      ) : null}

      {tab === "upgrade" ? (
        <UpgradeEpic
          initialGift={upgradeGift}
          onOpenInventory={() => {
            setUpgradeGift(null);
            setTab("inventory");
          }}
        />
      ) : null}

      {tab === "invite" ? <InviteScreen /> : null}

      {tab === "rewards" ? <RewardsScreen open={rewardsOpen} /> : null}

      {tab === "profile" ? (
        <ProfileScreen onOpenAdmin={() => setTab("admin")} onOpenRewards={() => setTab("rewards")} />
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
            data-nav={id}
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
            onClick={() => setTab(id)}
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

function Splash({ out }: { out: boolean }) {
  return (
    <div className={`splash${out ? " is-out" : ""}`} role="status" aria-label="Загрузка">
      <div className="splash-inner">
        <span className="splash-logo">Nova Gift</span>
        <span className="splash-bar" aria-hidden>
          <i />
        </span>
        <span className="splash-note">загрузка</span>
      </div>
    </div>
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
  onOpenFree,
  demo,
  inTelegram,
}: {
  onOpenGame: (id: GameId) => void;
  onOpenRocket: () => void;
  onOpenPlayHub: () => void;
  onOpenCases: () => void;
  onOpenFree: () => void;
  demo: boolean;
  inTelegram: boolean;
}) {
  return (
    <div className="fade-up">
      <LiveWinsRail inTelegram={inTelegram} demo={demo} />

      <div className="preview-stack">
        <RocketPlate onOpenGame={onOpenRocket} closed={CLOSED.rocket} />

        <RoulettePlate onOpen={() => onOpenGame("roulette")} closed={CLOSED.roulette} />
        <PlayHubPlate onOpen={onOpenPlayHub} />
      </div>

      <PromoCards onOpenCases={onOpenCases} onOpenFree={onOpenFree} />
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

function InventoryScreen({
  player,
  onPlayerUpdate,
  onUpgrade,
  onStatus,
}: {
  player: SessionPlayer;
  onPlayerUpdate: (p: SessionPlayer) => void;
  onUpgrade: (gift: ClaimedGift) => void;
  onStatus: (msg: string) => void;
}) {
  const [items, setItems] = useState<ClaimedGift[]>([]);
  const [floors, setFloors] = useState<Record<string, number>>({});
  const [floorSource, setFloorSource] = useState<string>("");
  const [flash, setFlash] = useState("");
  const [sellBusy, setSellBusy] = useState(false);
  const [sheet, setSheet] = useState<null | {
    kind: "sell" | "withdraw";
    gift?: ClaimedGift;
    /** The filed request, once the server has accepted it. */
    filed?: Withdrawal;
    error?: string;
  }>(null);
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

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

  async function confirmWithdraw(gift: ClaimedGift) {
    if (withdrawBusy) return;
    setWithdrawBusy(true);
    try {
      const res = await fetch("/api/gifts/withdraw", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ giftId: gift.id }),
      });
      const data = (await res.json()) as { withdrawal?: Withdrawal; error?: string };
      if (!res.ok || !data.withdrawal) {
        const error =
          data.error === "not_withdrawable"
            ? "Стартовый подарок вывести нельзя"
            : data.error === "telegram_required"
              ? "Вывод доступен только внутри Telegram"
              : data.error === "gift_not_found"
                ? "Подарок не найден"
                : data.error === "rate_limited"
                  ? "Слишком часто, подождите"
                  : "Не удалось отправить заявку";
        setSheet({ kind: "withdraw", gift, error });
        return;
      }
      setItems(removeClaimedGift(gift.id));
      setSheet({ kind: "withdraw", gift, filed: data.withdrawal });
    } catch {
      setSheet({ kind: "withdraw", gift, error: "Сеть недоступна" });
    } finally {
      setWithdrawBusy(false);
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

      <button type="button" className="account-btn" onClick={() => setAccountOpen(true)}>
        Ваша информация
        <span aria-hidden>›</span>
      </button>

      {accountOpen ? <AccountSheet onClose={() => setAccountOpen(false)} /> : null}

      {items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-[var(--muted)]">Пока пусто</p>
      ) : (
        <div className="gift-card-list mt-3">
          {[...items].sort((a, b) => priceOf(b) - priceOf(a)).map((g) => {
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
                    Продать {sellPayout(price).toFixed(2)} <TonIcon size={11} />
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

      {sheet?.kind === "sell" && sheet.gift ? createPortal(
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
              Получите {sellPayout(priceOf(sheet.gift)).toFixed(2)} TON на баланс (комиссия 10%)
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
        </div>,
        document.body,
      ) : null}

      {sheet?.kind === "withdraw" && sheet.gift ? createPortal(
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
              {sheet.filed ? "Заявка принята" : "Вывести подарок"}
            </h3>
            <p className="inv-modal-text">
              {sheet.gift.name} #{sheet.gift.nftId}
              <br />
              {sheet.filed ? (
                <>
                  Ожидайте: <strong>{formatWait(sheet.filed.minutesLeft)}</strong>
                </>
              ) : (
                "Подарок отправим вам в Telegram"
              )}
            </p>
            {sheet.filed ? <SupportNote /> : null}
            {sheet.error ? <p className="wd-error">{sheet.error}</p> : null}
            <div className="inv-modal-actions">
              {sheet.filed ? null : (
                <button
                  type="button"
                  className="btn gift-btn gift-btn-withdraw w-full"
                  disabled={withdrawBusy}
                  onClick={() => void confirmWithdraw(sheet.gift!)}
                >
                  {withdrawBusy ? "Отправляем…" : "Отправить на вывод"}
                </button>
              )}
              <button
                type="button"
                className="btn btn-soft w-full py-2.5"
                onClick={() => setSheet(null)}
              >
                В инвентарь
              </button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </section>
  );
}

type AdminSection = "luck" | "access" | "withdrawals" | "referrals" | "players";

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
  const [tonInput, setTonInput] = useState(String(player.wallet.ton));
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [luckBusy, setLuckBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<AdminSection>("luck");
  const [appOpen, setAppOpen] = useState<boolean | null>(null);

  useEffect(() => {
    void fetch("/api/admin/access")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { open?: boolean } | null) => {
        if (d && typeof d.open === "boolean") setAppOpen(d.open);
      })
      .catch(() => {});
  }, []);

  async function setAccess(open: boolean) {
    if (!open && !window.confirm("Закрыть мини-апп для всех, кроме админов?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ open }),
      });
      if (res.ok) {
        setAppOpen(open);
        setStatus(open ? "Мини-апп открыт для всех" : "Мини-апп закрыт для всех");
      } else setStatus("Не получилось, попробуйте ещё раз");
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      setBusy(false);
    }
  }

  async function toggleBlock(u: AdminPlayerRow) {
    const next = !u.blocked;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/players/block", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId: u.id, blocked: next }),
      });
      if (res.ok) {
        setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, blocked: next } : x)));
        setStatus(next ? "Игрок заблокирован" : "Игрок разблокирован");
      } else if (res.status === 409) setStatus("Админа заблокировать нельзя");
      else setStatus("Не получилось, попробуйте ещё раз");
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      setBusy(false);
    }
  }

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
    setTonInput(String(row.ton));
    setStatus("");
  }

  async function saveBalance() {
    const ton = Number(tonInput);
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
        body: JSON.stringify({ playerId: selectedId, ton }),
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
      setStatus(`Сохранено: ${formatTon(data.player.wallet.ton)} TON`);
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      setBusy(false);
    }
  }

  const onlineCount = users.filter((u) => u.online).length;
  const sections: { id: AdminSection; label: string }[] = [
    { id: "luck", label: "Удача" },
    { id: "access", label: "Доступ" },
    { id: "withdrawals", label: "Выводы" },
    { id: "referrals", label: "Рефералы" },
    { id: "players", label: "Игроки" },
  ];

  return (
    <section className="fade-up admin-screen px-4 pt-1">
      <div className="admin-head">
        <div>
          <h2 className="section-title">Админ-панель</h2>
          <div className="admin-sub">
            {loading ? "Загрузка…" : `${users.length} в базе · ${onlineCount} онлайн`}
          </div>
        </div>
        <button type="button" className="btn btn-soft px-3 py-1.5 text-xs" onClick={onClose}>
          Закрыть
        </button>
      </div>

      <div className="acc-tabs admin-tabs" role="tablist">
        {sections.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={section === x.id}
            onClick={() => setSection(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>

      {section === "luck" ? (
        <div className="admin-luck">
          <div className="text-xs font-semibold">Моя удача</div>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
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
      ) : null}

      {section === "access" ? (
        <div className="admin-luck">
          <div className="text-xs font-semibold">Вход в мини-апп</div>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Сейчас: {appOpen === null ? "…" : appOpen ? "открыт для всех" : "закрыт, заходят только админы"}.
            Выключатель действует сразу, перезапуск не нужен.
          </p>
          <div className="admin-luck-chips mt-3">
            <button
              type="button"
              className={`admin-luck-chip ${appOpen === true ? "is-active" : ""}`}
              disabled={busy || appOpen === null}
              onClick={() => void setAccess(true)}
            >
              Открыть всем
            </button>
            <button
              type="button"
              className={`admin-luck-chip ${appOpen === false ? "is-active" : ""}`}
              disabled={busy || appOpen === null}
              onClick={() => void setAccess(false)}
            >
              Закрыть всем
            </button>
          </div>
          <p className="mt-3 text-[11px] text-[var(--muted)]">
            Блокировка отдельного игрока: вкладка «Игроки», выберите игрока и нажмите «Заблокировать».
          </p>
        </div>
      ) : null}

      {section === "withdrawals" ? <AdminWithdrawals /> : null}
      {section === "referrals" ? <AdminReferrals /> : null}

      {section === "players" ? (
        <>
          <div className="admin-user-list">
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
                        {u.blocked ? "заблокирован" : u.online ? "в сети" : "не в сети"}
                        {u.telegramId != null ? ` · ${u.telegramId}` : " · demo"}
                      </span>
                    </span>
                    <span className="admin-user-bal">{formatTon(u.ton)} TON</span>
                  </button>
                );
              })
            )}
          </div>

          {selected ? (
            <div className="admin-balance">
              <div className="text-xs font-semibold">
                Баланс · {selected.username ? `@${selected.username}` : selected.displayName}
                {selected.id === player.id ? " (вы)" : ""}
              </div>
              <label className="exchange-field mt-2">
                <span>TON</span>
                <input
                  inputMode="decimal"
                  value={tonInput}
                  onChange={(e) => setTonInput(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="btn btn-purple mt-3 w-full py-2.5 text-sm"
                disabled={busy || loading}
                onClick={() => void saveBalance()}
              >
                {busy ? "Сохраняем…" : "Сохранить баланс"}
              </button>
              {selected.id !== player.id ? (
                <button
                  type="button"
                  className="btn btn-soft mt-2 w-full py-2.5 text-sm"
                  disabled={busy || loading}
                  onClick={() => void toggleBlock(selected)}
                >
                  {selected.blocked ? "Разблокировать игрока" : "Заблокировать игрока"}
                </button>
              ) : null}
              <p className="mt-2 text-center text-[10px] text-[var(--muted)]">
                Баланс пишется в базу и остаётся после выхода из мини-приложения
              </p>
            </div>
          ) : null}
        </>
      ) : null}

      {status ? (
        <p className="mt-2 text-center text-xs text-[var(--gold)]" role="status">
          {status}
        </p>
      ) : null}
    </section>
  );
}

/** The large header figure: fewer decimals as the number grows, rounded down. */
function formatBalance(n: number) {
  const digits = n >= 10_000 ? 0 : n >= 100 ? 2 : 4;
  const step = 10 ** digits;
  return formatTon(Math.floor(n * step + 1e-6) / step);
}

function formatTon(n: number) {
  return n.toLocaleString("ru-RU", { maximumFractionDigits: 4 });
}
