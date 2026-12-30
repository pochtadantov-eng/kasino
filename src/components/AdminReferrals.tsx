"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminReferrer } from "@/lib/referralShared";

const ton = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 6 });

/** What is owed to inviters: send the TON yourself, then mark it here. */
export function AdminReferrals() {
  const [items, setItems] = useState<AdminReferrer[]>([]);
  const [linksCounted, setLinksCounted] = useState(true);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/referrals", { cache: "no-store" });
      const data = (await res.json()) as { referrers?: AdminReferrer[]; linksCounted?: boolean };
      if (res.ok && data.referrers) {
        setItems(data.referrers);
        setLinksCounted(data.linksCounted !== false);
      }
    } catch {
      setStatus("Сеть недоступна");
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 20_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function paid(r: AdminReferrer) {
    const who = r.username ? `@${r.username}` : r.displayName;
    if (!window.confirm(`Вы уже отправили ${ton(r.owed)} TON игроку ${who}?`)) return;
    setBusy(r.playerId);
    setStatus("");
    try {
      const res = await fetch("/api/admin/referrals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId: r.playerId, amount: r.owed }),
      });
      if (!res.ok) setStatus("Сумма изменилась, проверьте список");
      await load();
    } catch {
      setStatus("Сеть недоступна");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="admin-wd mt-3">
      <div className="text-xs font-semibold">Рефералы · {items.length}</div>
      {linksCounted ? null : (
        <p className="wd-error">
          Бот сейчас не засчитывает приглашения: включите Main Mini App в BotFather или подключите webhook.
        </p>
      )}
      {items.map((r) => (
        <div key={r.playerId} className="admin-wd-row">
          <span className="wd-meta">
            <b>
              {r.username ? (
                <a href={`https://t.me/${r.username}`} target="_blank" rel="noreferrer">
                  @{r.username}
                </a>
              ) : (
                r.displayName
              )}
            </b>
            <span>
              id {r.telegramId} · друзей {r.invited} · пополнили на {ton(r.deposits)} TON
            </span>
            <span className={r.owed > 0 ? "wd-left" : undefined}>
              К выплате {ton(r.owed)} TON · выплачено {ton(r.paid)}
            </span>
          </span>
          {r.owed > 0 ? (
            <button type="button" className="btn btn-soft" disabled={busy === r.playerId} onClick={() => void paid(r)}>
              Выплатил
            </button>
          ) : null}
        </div>
      ))}
      {status ? <p className="mt-1 text-[11px] text-[var(--muted)]">{status}</p> : null}
    </div>
  );
}
