"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GiftStill } from "@/components/GiftLottie";
import { SupportNote } from "@/components/Withdrawals";
import type { HistoryFilter, Operation } from "@/lib/historyShared";
import { formatWait, type Withdrawal } from "@/lib/withdrawTime";

type Tab = "requests" | HistoryFilter;

const TABS: { id: Tab; label: string }[] = [
  { id: "requests", label: "Заявки" },
  { id: "all", label: "Все" },
  { id: "out", label: "Списания" },
  { id: "in", label: "Пополнения" },
];

function money(op: Operation) {
  const value = Math.abs(op.amount).toLocaleString("ru-RU", { maximumFractionDigits: 4 });
  return `${op.amount > 0 ? "+" : "−"}${value} ${op.currency === "ton" ? "TON" : "★"}`;
}

function when(at: number) {
  return new Date(at).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type Data = { tab: Tab; requests: Withdrawal[]; operations: Operation[]; limit: number };

async function fetchTab(tab: Tab): Promise<Data> {
  const url = tab === "requests" ? "/api/gifts/withdraw" : `/api/wallet/history?type=${tab}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("load_failed");
  const body = (await res.json()) as { withdrawals?: Withdrawal[]; operations?: Operation[]; limit?: number };
  return { tab, requests: body.withdrawals ?? [], operations: body.operations ?? [], limit: body.limit ?? 0 };
}

function Request({ w }: { w: Withdrawal }) {
  return (
    <div className="wd-row">
      <GiftStill slug={w.slug} nftId={w.nftId} imageUrl={w.imageUrl} className="wd-img" />
      <span className="wd-meta">
        <b>
          {w.name} #{w.nftId}
        </b>
        {w.status === "sent" ? (
          <span className="wd-left">Отправлен</span>
        ) : w.status === "returned" ? (
          <span className="wd-state">Возвращён в инвентарь</span>
        ) : w.minutesLeft > 0 ? (
          <span className="wd-left">Осталось {formatWait(w.minutesLeft)}</span>
        ) : (
          <span className="wd-left is-late">Время ожидания вышло</span>
        )}
      </span>
    </div>
  );
}

export function AccountSheet({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("requests");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    const load = () =>
      fetchTab(tab)
        .then((next) => {
          if (alive) setData(next);
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    void load();
    // keeps the countdowns moving while the sheet is open
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [tab]);

  // never show one tab's rows under another's name
  const shown = data?.tab === tab ? data : null;
  const count = shown ? (tab === "requests" ? shown.requests.length : shown.operations.length) : 0;

  return createPortal(
    <div className="up-sheet-back" onClick={onClose}>
      <div className="up-sheet" role="dialog" aria-modal="true" aria-label="Ваша информация" onClick={(e) => e.stopPropagation()}>
        <span className="up-grip" aria-hidden />
        <div className="up-head">
          <h3>Ваша информация</h3>
          <button type="button" className="up-x" aria-label="Закрыть" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="acc-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="up-body">
          {!shown ? (
            <div className="up-empty">{failed ? "Не удалось загрузить" : "Загрузка…"}</div>
          ) : count === 0 ? (
            <div className="up-empty">Пока пусто</div>
          ) : tab === "requests" ? (
            <div className="acc-list">
              {shown.requests.map((w) => (
                <Request key={w.id} w={w} />
              ))}
              <SupportNote />
            </div>
          ) : (
            <div className="acc-list">
              {shown.operations.map((op) => (
                <div key={op.id} className="acc-row">
                  <span className="wd-meta">
                    <b>{op.title}</b>
                    <span>{when(op.at)}</span>
                  </span>
                  <span className={`acc-amount${op.amount > 0 ? " is-in" : ""}`}>{money(op)}</span>
                </div>
              ))}
              {count >= shown.limit ? <p className="wd-support">Показаны последние {shown.limit} операций</p> : null}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
