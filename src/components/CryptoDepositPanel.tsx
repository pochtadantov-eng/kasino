"use client";

import { useEffect, useState } from "react";
import { CHAIN, THEME, useTonConnectUI, useTonWallet } from "@tonconnect/ui-react";
import { Backdrop, Sparks } from "@/components/HubPreviews";
import { LimitDialog } from "@/components/LimitDialog";
import { TonCoin, UsdtCoin } from "@/components/TonCoin";
import { TonIcon } from "@/components/TonIcon";
import { DEPOSIT_LIMITS } from "@/lib/limits";
import type { SessionPlayer } from "@/lib/types";

type Asset = "ton" | "usdt";

const ASSETS = {
  ton: { label: "TON", Coin: TonCoin, amounts: [0.5, 1, 2, 5, 10], ...DEPOSIT_LIMITS.ton },
  usdt: { label: "USDT", Coin: UsdtCoin, amounts: [1, 5, 10, 25, 50], ...DEPOSIT_LIMITS.usdt },
} as const;

const ERRORS: Record<string, string> = {
  not_enough_usdt: "На этом кошельке не хватает USDT в сети TON",
  rate_unavailable: "Не получили курс TON. Попробуйте через минуту",
  toncenter_unavailable: "Сеть TON не отвечает. Попробуйте через минуту",
  rate_limited: "Слишком часто. Подождите минуту",
};

function shortAddress(addr: string) {
  if (addr.length < 12) return addr;
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

export function CryptoDepositPanel({
  onCredited,
  onStatus,
}: {
  onCredited: (player: SessionPlayer) => void;
  onStatus: (msg: string) => void;
}) {
  const wallet = useTonWallet();
  const [tonConnectUI] = useTonConnectUI();
  const [asset, setAsset] = useState<Asset>("ton");
  const [input, setInput] = useState("1");
  const [tonUsd, setTonUsd] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const { label, Coin, amounts, min, max } = ASSETS[asset];
  const amount = Number(input.replace(",", "."));
  const valid = Number.isFinite(amount) && amount >= min && amount <= max;

  useEffect(() => {
    tonConnectUI.uiOptions = {
      language: "ru",
      uiPreferences: { theme: THEME.DARK },
      actionsConfiguration: { skipRedirectToWallet: "never" },
    };
  }, [tonConnectUI]);

  useEffect(() => {
    let alive = true;
    void fetch("/api/rates")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        // "fallback" is a built-in guess, not a price worth showing.
        if (alive && data?.rate && data.rate.source !== "fallback") setTonUsd(data.rate.tonUsd);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  function pickAsset(next: Asset) {
    setAsset(next);
    setInput(next === "ton" ? "1" : "5");
    onStatus("");
  }

  async function connectWallet() {
    onStatus("");
    await tonConnectUI.openModal();
  }

  async function disconnect() {
    await tonConnectUI.disconnect();
    onStatus("Кошелёк отключён");
  }

  async function pay() {
    if (!wallet) return connectWallet();
    if (wallet.account.chain !== CHAIN.MAINNET) {
      onStatus("Переключите кошелёк на основную сеть TON");
      return;
    }
    setBusy(true);
    onStatus("Создаём счёт…");
    try {
      const intentRes = await fetch("/api/wallet/ton/intent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ asset, amount, sender: wallet.account.address }),
      });
      const intent = await intentRes.json();
      if (!intentRes.ok) {
        onStatus(ERRORS[intent.error] ?? "Не удалось создать счёт");
        return;
      }

      onStatus("Подтвердите перевод в кошельке…");
      await tonConnectUI.sendTransaction({
        validUntil: Math.floor(Date.now() / 1000) + 600,
        network: CHAIN.MAINNET,
        from: wallet.account.address,
        messages: [intent.message],
      });

      onStatus("Проверяем сеть TON…");
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 2500));
        const conf = await fetch("/api/wallet/ton/confirm", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ depositId: intent.depositId }),
        });
        const data = await conf.json();
        if (data.credited) {
          onCredited(data.player);
          const paid = data.usdt === null ? "" : ` за ${data.usdt} USDT`;
          onStatus(`Зачислено ${data.amount} TON${paid}`);
          return;
        }
      }
      onStatus("Перевод отправлен. Как только сеть подтвердит, баланс пополнится — можно закрыть и открыть приложение.");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "";
      onStatus(/reject|cancel|declin|закрыт/i.test(msg) ? "Перевод отменён" : "Ошибка TON Connect");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="wl-assets">
        {(Object.keys(ASSETS) as Asset[]).map((key) => {
          const item = ASSETS[key];
          return (
            <button
              key={key}
              type="button"
              className={`wl-asset is-${key}${asset === key ? " is-on" : ""}`}
              onClick={() => pickAsset(key)}
            >
              <item.Coin className="wl-asset-coin" />
              <span>
                <b>{item.label}</b>
                <small>сеть TON</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className={`wl-hero is-${asset}`}>
        <Backdrop symbol="gem" />
        <Sparks />
        <Coin className="wl-hero-art" />
        <label className="wl-hero-input">
          <input
            inputMode="decimal"
            value={input}
            aria-label={`Сумма ${label}`}
            style={{ width: `${Math.max(1, input.length)}ch` }}
            onChange={(e) => setInput(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))}
          />
          <span>{label}</span>
        </label>
        <span className="wl-hero-sub">
          {!valid
            ? `от ${min} до ${max} ${label}`
            : asset === "ton"
              ? "зачислим на баланс TON"
              : tonUsd
                ? `≈ ${(amount / tonUsd).toFixed(2)} TON на баланс`
                : "зачислим в TON по курсу"}
        </span>
      </div>

      <div className="wl-chips">
        {amounts.map((value) => (
          <button
            key={value}
            type="button"
            className={amount === value ? "is-on" : ""}
            onClick={() => setInput(String(value))}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="wl-note">
        <b>Только TON и USDT в сети TON</b>
        <span>
          {asset === "usdt"
            ? "USDT из других сетей (TRC-20, ERC-20, BEP-20) не зачислится. На комиссию нужно 0.05 TON на кошельке, остаток вернётся."
            : "Перевод из другой сети не зачислится."}
        </span>
      </div>

      {wallet ? (
        <div className="wl-wallet">
          <span>
            <TonIcon size={16} />
            {shortAddress(wallet.account.address)}
          </span>
          <button type="button" onClick={() => void disconnect()}>
            Отключить
          </button>
        </div>
      ) : null}

      <button
        type="button"
        className={`wl-pay is-${asset}`}
        disabled={busy || (Boolean(wallet) && !valid)}
        onClick={() => void pay()}
      >
        {!wallet ? "Подключить кошелёк" : busy ? "Ждём сеть…" : valid ? `Пополнить ${amount} ${label}` : "Введите сумму"}
      </button>

      {amount > max ? (
        <LimitDialog
          max={`${max} ${label}`}
          onAccept={() => setInput(String(max))}
          onDecline={() => setInput("")}
        />
      ) : null}
    </div>
  );
}
