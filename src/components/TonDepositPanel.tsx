"use client";

import { useState } from "react";
import { beginCell } from "@ton/core";
import {
  TonConnectButton,
  useTonConnectUI,
  useTonWallet,
} from "@tonconnect/ui-react";
import type { SessionPlayer } from "@/lib/types";

const TON_AMOUNTS = [0.1, 0.5, 1, 2, 5];

function commentPayload(memo: string): string {
  return beginCell().storeUint(0, 32).storeStringTail(memo).endCell().toBoc().toString("base64");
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

  async function depositTon() {
    if (!enabled) {
      onStatus("Добавьте TON_RECEIVE_ADDRESS в секреты приложения");
      return;
    }
    if (!wallet) {
      await tonConnectUI.openModal();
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
        if (data.credited || data.alreadyCredited) {
          onCredited(data.player);
          onStatus(`Зачислено ${amount} TON`);
          credited = true;
          break;
        }
      }
      if (!credited) {
        onStatus("Перевод отправлен. Баланс обновится после подтверждения в сети (обычно до минуты).");
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Отмена";
      onStatus(
        /reject|cancel|закрыт/i.test(msg) ? "Перевод отменён" : "Ошибка TON Connect",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-card)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">TON-кошелёк</p>
          <p className="text-xs text-[var(--muted)]">
            Tonkeeper, Wallet, MyTonWallet и другие через TON Connect
          </p>
        </div>
        <TonConnectButton />
      </div>

      {!enabled ? (
        <p className="text-sm text-[var(--gold)]">
          Для приёма TON добавьте секрет TON_RECEIVE_ADDRESS — адрес вашего кошелька в сети TON.
        </p>
      ) : (
        <>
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
            {busy ? "Ждём сеть…" : wallet ? `Пополнить ${amount} TON` : "Подключить кошелёк"}
          </button>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[var(--muted)]">
            {["Tonkeeper", "Wallet", "MyTonWallet", "OpenMask", "Tonhub", "Bitget Wallet"].map(
              (name) => (
                <div
                  key={name}
                  className="rounded-xl border border-[var(--line)] bg-black/20 px-3 py-2 text-center"
                >
                  {name}
                </div>
              ),
            )}
          </div>
        </>
      )}
    </div>
  );
}
