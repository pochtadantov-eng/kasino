"use client";

import { useCallback, useEffect, useState } from "react";
import { formatWait, SUPPORT_USERNAME, WITHDRAW_STEPS, type AdminWithdrawal } from "@/lib/withdrawTime";

/** What the operator does next with a request at stage 1, 2 and 3. */
const NEXT = [
  { outcome: "review", label: "В работу" },
  { outcome: "approve", label: "Подтвердить" },
  { outcome: "sent", label: "Отправил" },
] as const;

export function SupportNote() {
  return (
    <p className="wd-support">
      Если после этого времени подарок не пришёл, напишите в поддержку{" "}
      <a href={`https://t.me/${SUPPORT_USERNAME}`} target="_blank" rel="noreferrer">
        @{SUPPORT_USERNAME}
      </a>
    </p>
  );
}

/** The operator's queue: send the gift in Telegram, then mark it here. */
export function AdminWithdrawals() {
  const [items, setItems] = useState<AdminWithdrawal[]>([]);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/withdrawals", { cache: "no-store" });
      const data = (await res.json()) as { withdrawals?: AdminWithdrawal[] };
      if (res.ok && data.withdrawals) setItems(data.withdrawals);
    } catch {
      setStatus("Сеть недоступна");
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 20_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function act(w: AdminWithdrawal, outcome: (typeof NEXT)[number]["outcome"] | "returned") {
    if (outcome === "sent" && !window.confirm(`Подарок ${w.name} уже отправлен игроку?`)) return;
    if (outcome === "returned" && !window.confirm(`Вернуть ${w.name} в инвентарь игрока?`)) return;
    setBusy(w.id);
    setStatus("");
    try {
      const res = await fetch("/api/admin/withdrawals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: w.id, outcome }),
      });
      if (!res.ok) setStatus("Не получилось, обновите список");
      await load();
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="admin-wd mt-3">
      <div className="text-xs font-semibold">Заявки на вывод · {items.length}</div>
      {items.map((w) => (
        <div key={w.id} className="admin-wd-row">
          <span className="wd-meta">
            <b>
              {w.name} #{w.nftId}
            </b>
            <span>
              {w.username ? (
                <a href={`https://t.me/${w.username}`} target="_blank" rel="noreferrer">
                  @{w.username}
                </a>
              ) : (
                w.displayName
              )}{" "}
              · id {w.telegramId}
            </span>
            <span className="wd-state">{WITHDRAW_STEPS[w.stage - 1]}</span>
            <span className={w.minutesLeft > 0 ? "wd-left" : "wd-left is-late"}>
              {w.minutesLeft > 0 ? `Осталось ${formatWait(w.minutesLeft)}` : "Просрочено"}
            </span>
          </span>
          <button
            type="button"
            className="btn btn-soft"
            disabled={busy === w.id}
            onClick={() => void act(w, NEXT[w.stage - 1]!.outcome)}
          >
            {NEXT[w.stage - 1]!.label}
          </button>
          <button type="button" className="btn btn-soft" disabled={busy === w.id} onClick={() => void act(w, "returned")}>
            Вернуть
          </button>
        </div>
      ))}
      {status ? <p className="mt-1 text-[11px] text-[var(--muted)]">{status}</p> : null}
    </div>
  );
}
