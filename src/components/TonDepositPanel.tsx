"use client";

import { useEffect, useState } from "react";
import { beginCell } from "@ton/core";
import { THEME, useTonConnectUI, useTonWallet } from "@tonconnect/ui-react";
import type { SessionPlayer } from "@/lib/types";
import { TonIcon } from "@/components/TonIcon";

const TON_AMOUNTS = [0.1, 0.5, 1, 2, 5];

function commentPayload(memo: string): string {
  return beginCell().storeUint(0, 32).storeStringTail(memo).endCell().toBoc().toString("base64");
}

function shortAddress(addr: string) {
  if (addr.length < 12) return addr;
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

export function TonDepositPanel({
  enabled,
  onCredited,
  onStatus,
}: {
  enabled: boolean;
  onCredited: (player: SessionPlayer) => void;
  onStatus: (msg: string) => void;
}) {
  const wallet = useTonWallet();
  const [tonConnectUI] = useTonConnectUI();
  const [amount, setAmount] = useState(0.5);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    tonConnectUI.uiOptions = {
      language: "ru",
      uiPreferences: { theme: THEME.DARK },
      actionsConfiguration: {
        skipRedirectToWallet: "never",
      },
    };
  }, [tonConnectUI]);

  async function connectWallet() {
    onStatus("");
    await tonConnectUI.openModal();
  }

  async function disconnect() {
    await tonConnectUI.disconnect();
    onStatus("Кошелёк отключён");
  }

  async function depositTon() {
    if (!enabled) {
      onStatus("Добавьте TON_RECEIVE_ADDRESS в секреты приложения");
      return;
    }
    if (!wallet) {
      await connectWallet();
      return;
    }
    setBusy(true);
    onStatus("Создаём счёт TON…");
    try {
      const intentRes = await fetch("/api/wallet/ton/intent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const intent = await intentRes.json();
      if (!intentRes.ok) {
        onStatus(
          intent.error === "ton_receive_not_configured"
            ? "Адрес приёма TON не задан"
            : "Не удалось создать депозит",
        );
        return;
      }

      onStatus("Подтвердите перевод в кошельке…");
      await tonConnectUI.sendTransaction({
        validUntil: Math.floor(Date.now() / 1000) + 600,
        messages: [
          {
            address: intent.address,
            amount: intent.nano,
            payload: commentPayload(intent.memo),
          },
        ],
      });

      onStatus("Проверяем сеть TON…");
      let credited = false;
      for (let i = 0; i < 16; i++) {
        await new Promise((r) => setTimeout(r, 2500));
        const conf = await fetch("/api/wallet/ton/confirm", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ depositId: intent.depositId }),
        });
        const data = await conf.json();
        if (data.credited) {
          onCredited(data.player);
          onStatus(`Зачислено ${data.amount} TON`);
          credited = true;
          break;
        }
      }
      if (!credited) {
        onStatus("Перевод отправлен. Как только сеть подтвердит, TON зачислятся — можно закрыть и открыть приложение.");
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Отмена";
      onStatus(/reject|cancel|закрыт/i.test(msg) ? "Перевод отменён" : "Ошибка TON Connect");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) {
    return (
      <p className="rounded-2xl border border-[var(--line)] bg-[var(--bg-card)] p-4 text-sm text-[var(--gold)]">
        Для приёма TON добавьте секрет TON_RECEIVE_ADDRESS — адрес вашего кошелька.
      </p>
    );
  }

  // Как на скрине: только большая синяя кнопка → модалка TON Connect (Telegram / Keeper / Walt…).
  if (!wallet) {
    return (
      <div className="px-1 pt-2">
        <button
          type="button"
          className="connect-wallet-btn"
          onClick={() => void connectWallet()}
        >
          <TonIcon size={18} />
          Подключить кошелёк
        </button>
      </div>
    );
  }

  const address =
    wallet.account?.address ||
    ("device" in wallet ? String((wallet as { device?: { appName?: string } }).device?.appName || "") : "");

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-card)] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 rounded-full bg-black/30 px-3 py-2 text-sm">
          <TonIcon size={16} className="shrink-0" />
          <span className="truncate font-medium">
            {address ? shortAddress(address) : "Кошелёк подключён"}
          </span>
        </div>
        <button type="button" className="btn btn-soft px-3 py-2 text-xs" onClick={() => void disconnect()}>
          Выйти
        </button>
      </div>

      <p className="mb-2 text-xs text-[var(--muted)]">Сумма TON</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {TON_AMOUNTS.map((value) => (
          <button
            key={value}
            type="button"
            className={`btn px-3 py-2 text-sm ${amount === value ? "btn-purple" : "btn-soft"}`}
            onClick={() => setAmount(value)}
          >
            {value} TON
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-purple w-full py-3.5"
        disabled={busy}
        onClick={() => void depositTon()}
      >
        {busy ? "Ждём сеть…" : `Пополнить ${amount} TON`}
      </button>
    </div>
  );
}
