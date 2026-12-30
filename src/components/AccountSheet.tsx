"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GiftStill } from "@/components/GiftLottie";
import { SupportNote } from "@/components/Withdrawals";
import { syncClaimedGiftsFromServer } from "@/lib/claimedGifts";
import type { HistoryFilter, Operation } from "@/lib/historyShared";
import { formatWait, WITHDRAW_LOCKED_STAGE, WITHDRAW_STEPS, type Withdrawal } from "@/lib/withdrawTime";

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

function Request({ w, onCancel }: { w: Withdrawal; onCancel: () => void }) {
  const closed = w.status === "returned" || w.status === "cancelled";
  const step = w.status === "sent" ? WITHDRAW_STEPS.length : w.stage;
  return (
    <div className="wd-row is-request">
      <GiftStill slug={w.slug} nftId={w.nftId} imageUrl={w.imageUrl} className="wd-img" />
      <span className="wd-meta">
        <b>
          {w.name} #{w.nftId}
        </b>
        {w.status === "sent" ? (
          <span className="wd-left">Отправлен</span>
        ) : w.status === "returned" ? (
          <span className="wd-state">Возвращён в инвентарь</span>
        ) : w.status === "cancelled" ? (
          <span className="wd-state">Вывод отменён</span>
        ) : w.minutesLeft > 0 ? (
          <span className="wd-left">Осталось {formatWait(w.minutesLeft)}</span>
        ) : (
          <span className="wd-left is-late">Время ожидания вышло</span>
        )}
      </span>
      {w.status === "pending" && w.stage < WITHDRAW_LOCKED_STAGE ? (
        <button type="button" className="wd-cancel" onClick={onCancel}>
          Отменить вывод
        </button>
      ) : null}
      {closed ? null : (
        <div className="wd-progress">
          <div className="wd-steps" aria-hidden>
            {WITHDRAW_STEPS.map((name, i) => (
              <i key={name} className={i < step ? "is-on" : ""} />
            ))}
          </div>
          <span>{WITHDRAW_STEPS[step - 1]}</span>
        </div>
      )}
    </div>
  );
}

export function AccountSheet({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("requests");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  /** The request waiting for "are you sure". */
  const [asking, setAsking] = useState<Withdrawal | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [changes, setChanges] = useState(0);

  async function cancel(w: Withdrawal) {
    setCancelling(true);
    setError("");
    try {
      const res = await fetch("/api/gifts/withdraw/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: w.id }),
      });
      if (res.ok) await syncClaimedGiftsFromServer(); // the gift is back in the inventory
      else setError(res.status === 409 ? "Эту заявку уже нельзя отменить" : "Не получилось отменить");
    } catch {
      setError("Сеть недоступна");
    } finally {
      setCancelling(false);
      setAsking(null);
      setChanges((n) => n + 1);
    }
  }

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
  }, [tab, changes]);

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
              {error ? <p className="wd-error">{error}</p> : null}
              {shown.requests.map((w) => (
                <Request key={w.id} w={w} onCancel={() => setAsking(w)} />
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
      {asking ? (
        <div className="inv-modal-backdrop wd-ask" onClick={(e) => e.stopPropagation()}>
          <div className="inv-modal" role="alertdialog" aria-modal="true" aria-label="Отмена вывода">
            <p className="inv-modal-title wd-ask-title">Вы уверены, что хотите отменить вывод?</p>
            <p className="inv-modal-text">
              {asking.name} #{asking.nftId}
            </p>
            <div className="inv-modal-actions">
              <button type="button" className="btn wd-yes" disabled={cancelling} onClick={() => void cancel(asking)}>
                Да, отменить
              </button>
              <button type="button" className="btn btn-soft" disabled={cancelling} onClick={() => setAsking(null)}>
                Нет
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
