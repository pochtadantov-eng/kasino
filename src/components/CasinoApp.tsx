"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { Currency, SessionPlayer } from "@/lib/types";

type GameId = "slots" | "roulette" | "dice";
type Payments = { stars: boolean; ton: boolean; demoMode: boolean };

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        initData: string;
        initDataUnsafe?: { user?: { first_name?: string; username?: string } };
        openInvoice?: (url: string, cb?: (status: string) => void) => void;
        HapticFeedback?: { impactOccurred: (style: string) => void };
        themeParams?: Record<string, string>;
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
  const [game, setGame] = useState<GameId>("slots");
  const [currency, setCurrency] = useState<Currency>("stars");
  const [stake, setStake] = useState(5);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<string>("");
  const [slotsReels, setSlotsReels] = useState<string[]>(["✦", "★", "◆"]);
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
          tg.setHeaderColor?.("#07080c");
          tg.setBackgroundColor?.("#07080c");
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
              : "Откройте Kasino из Telegram-бота — браузерный демо-режим выключен",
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

  const balanceLabel = useMemo(() => {
    if (!player) return "";
    return currency === "stars"
      ? `${formatStars(player.wallet.stars)} ★`
      : `${formatTon(player.wallet.ton)} TON`;
  }, [player, currency]);

  function haptic() {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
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
        setStatus(data.error === "insufficient_balance" ? "Недостаточно средств" : "Ставка не прошла");
        return;
      }
      setPlayer(data.player);
      if (game === "slots") {
        setSlotsReels(data.result.reels);
        setStatus(
          data.result.payout > 0
            ? `Выигрыш ×${data.result.multiplier}: +${formatAmount(data.result.payout, currency)}`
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
            ? `Выпало ${data.result.number} (${colorRu}) — выигрыш +${formatAmount(data.result.payout, currency)}`
            : `Выпало ${data.result.number} (${colorRu})`,
        );
      } else {
        setDiceRoll(data.result.roll);
        setStatus(
          data.result.payout > 0
            ? `Кости: ${data.result.roll} — выигрыш +${formatAmount(data.result.payout, currency)}`
            : `Кости: ${data.result.roll}`,
        );
      }
    });
  }

  async function deposit(amount: number) {
    if (!player) return;
    haptic();
    const mode =
      currency === "stars" && payments?.stars ? "stars_invoice" : currency === "ton" ? "ton_demo" : "demo";
    const res = await fetch("/api/wallet/deposit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currency, amount, mode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus("Пополнение не удалось");
      return;
    }
    if (data.invoiceLink) {
      const tg = window.Telegram?.WebApp;
      if (tg?.openInvoice) {
        tg.openInvoice(data.invoiceLink, async (status) => {
          if (status === "paid") {
            const me = await fetch("/api/me");
            if (me.ok) {
              const fresh = await me.json();
              setPlayer(fresh.player);
              setStatus(`Зачислено ${amount} ★`);
            }
          }
        });
      } else {
        window.open(data.invoiceLink, "_blank");
      }
      setDepositOpen(false);
      return;
    }
    setPlayer(data.player);
    setDepositOpen(false);
    setStatus(
      data.sample
        ? `Демо-пополнение: +${formatAmount(amount, currency)}`
        : `Пополнено: +${formatAmount(amount, currency)}`,
    );
  }

  if (bootError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-5">
        <p className="text-[var(--crimson)]">{bootError}</p>
      </main>
    );
  }

  if (!player) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-5">
        <div className="anim-in text-center">
          <p className="font-[family-name:var(--font-display)] text-4xl gold-text">KASINO</p>
          <p className="mt-3 text-sm text-[var(--muted)]">Открываем стол…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative mx-auto min-h-screen max-w-lg overflow-hidden px-4 pb-10 pt-5">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[52vh] opacity-80"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(224,179,90,0.16), transparent 60%), url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23e0b35a' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      <header className="anim-in relative z-10">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-[family-name:var(--font-display)] text-5xl leading-none tracking-[0.04em] gold-text">
              KASINO
            </p>
            <p className="mt-2 max-w-[16rem] text-sm text-[var(--muted)]">
              {inTelegram
                ? "Mini App бота — Stars и TON, слоты, рулетка, кости."
                : "Откройте из Telegram-бота для полного режима. Здесь доступно демо."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost px-3 py-2 text-xs"
            onClick={() => setDepositOpen(true)}
          >
            Пополнить
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="chip">
            <span className="text-[var(--muted)]">Игрок</span>
            <span>{player.displayName}</span>
          </span>
          <span className="chip">
            <span className="text-[var(--gold)]">{formatStars(player.wallet.stars)} ★</span>
          </span>
          <span className="chip">
            <span className="text-[var(--emerald)]">{formatTon(player.wallet.ton)} TON</span>
          </span>
          {player.demo || payments?.demoMode ? (
            <span className="chip text-[var(--muted)]">демо-баланс</span>
          ) : null}
        </div>
      </header>

      <section className="anim-in relative z-10 mt-7" style={{ animationDelay: "80ms" }}>
        <div className="flex gap-2">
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
              className={`btn flex-1 px-3 py-2.5 text-sm ${game === id ? "btn-primary" : "btn-ghost"}`}
              onClick={() => {
                setGame(id);
                setStatus("");
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section
        className="anim-in felt relative z-10 mt-5 rounded-sm p-4 shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
        style={{ animationDelay: "140ms" }}
      >
        {game === "slots" ? (
          <div className="flex justify-center gap-3 py-6">
            {slotsReels.map((symbol, i) => (
              <div
                key={`${symbol}-${i}-${spinning}`}
                className={`flex h-24 w-20 items-center justify-center border border-[var(--line)] bg-[rgba(7,8,12,0.65)] text-4xl ${spinning ? "anim-reel" : ""}`}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                {symbol}
              </div>
            ))}
          </div>
        ) : null}

        {game === "roulette" ? (
          <div className="py-4">
            <div
              className={`mx-auto flex h-28 w-28 items-center justify-center rounded-full border-2 border-[var(--gold)] bg-[rgba(7,8,12,0.7)] font-[family-name:var(--font-display)] text-4xl ${pending ? "anim-pulse" : ""}`}
            >
              {rouletteNumber ?? "•"}
            </div>
            <div className="mt-5 grid grid-cols-4 gap-2">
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
                  className={`btn px-2 py-2 text-xs ${rouletteBet === id ? "btn-primary" : "btn-ghost"}`}
                  onClick={() => setRouletteBet(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {game === "dice" ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-28 w-28 items-center justify-center border border-[var(--line)] bg-[rgba(7,8,12,0.7)] font-[family-name:var(--font-display)] text-5xl">
              {diceRoll ?? "⚅"}
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                className={`btn flex-1 py-2.5 text-sm ${dicePick === "low" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setDicePick("low")}
              >
                1–3 · ×1.92
              </button>
              <button
                type="button"
                className={`btn flex-1 py-2.5 text-sm ${dicePick === "high" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setDicePick("high")}
              >
                4–6 · ×1.92
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="anim-in relative z-10 mt-5" style={{ animationDelay: "200ms" }}>
        <div className="mb-3 flex gap-2">
          <button
            type="button"
            className={`btn flex-1 py-2 text-sm ${currency === "stars" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setCurrency("stars")}
          >
            Stars
          </button>
          <button
            type="button"
            className={`btn flex-1 py-2 text-sm ${currency === "ton" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setCurrency("ton")}
          >
            TON
          </button>
        </div>

        <p className="mb-2 text-xs uppercase tracking-[0.14em] text-[var(--muted)]">
          Ставка · баланс {balanceLabel}
        </p>
        <div className="flex flex-wrap gap-2">
          {stakes.map((value) => (
            <button
              key={value}
              type="button"
              className={`btn px-3 py-2 text-sm ${stake === value ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setStake(value)}
            >
              {currency === "stars" ? `${value} ★` : `${value} TON`}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-primary mt-5 w-full py-3.5 text-base"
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
            Слоты до ×25 · рулетка цвет ×2 · кости ×1.92
          </p>
        )}
      </section>

      {depositOpen ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 p-4 sm:items-center sm:justify-center">
          <div className="w-full max-w-md border border-[var(--line)] bg-[var(--bg-1)] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-[family-name:var(--font-display)] text-2xl gold-text">Пополнение</h2>
              <button type="button" className="btn btn-ghost px-2 py-1 text-sm" onClick={() => setDepositOpen(false)}>
                Закрыть
              </button>
            </div>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {currency === "stars" && payments?.stars
                ? "Оплата через Telegram Stars."
                : currency === "ton" && !payments?.ton
                  ? "Пополнение TON пока недоступно — скоро через TON Connect."
                  : "Демо-зачисление для теста."}
            </p>
            {currency === "ton" && !payments?.ton ? null : (
              <div className="mt-4 flex flex-wrap gap-2">
                {(currency === "stars" ? [10, 50, 100, 250] : [0.5, 1, 2, 5]).map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    className="btn btn-ghost px-3 py-2 text-sm"
                    onClick={() => void deposit(amount)}
                  >
                    +{currency === "stars" ? `${amount} ★` : `${amount} TON`}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </main>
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
