"use client";

/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useState } from "react";
import { TonIcon } from "@/components/TonIcon";
import { LEVELS } from "@/lib/levels";
import { formatCountdown } from "@/lib/ratingShared";
import type { RaffleDto, RewardsData, TaskDto } from "@/lib/rewardsShared";

const num = (n: number, d = 0) => n.toLocaleString("ru-RU", { maximumFractionDigits: d });

const ERRORS: Record<string, string> = {
  tickets: "Не хватает билетов",
  closed: "Розыгрыш уже завершён",
  level: "Нужен более высокий уровень",
  bad_amount: "Укажите количество билетов",
  not_done: "Задание ещё не выполнено",
  already: "Награда уже получена",
};

function Raffle({
  raffle,
  balance,
  now,
  onEnter,
}: {
  raffle: RaffleDto;
  balance: number;
  now: number;
  onEnter: (id: string, tickets: number) => Promise<string>;
}) {
  const [amount, setAmount] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const left = raffle.endsAt - now;
  const open = raffle.status === "open" && left > 0;
  const { days, clock } = formatCountdown(left);

  async function submit(n: number) {
    setBusy(true);
    setMsg("");
    setMsg(await onEnter(raffle.id, n));
    setAmount("");
    setBusy(false);
  }

  return (
    <div className={`rw-raffle is-${raffle.kind}${raffle.locked ? " is-locked" : ""}`}>
      <div className="rw-raffle-head">
        <img src={`/art/gifts/${raffle.prize.slug}.webp`} alt="" className="rw-prize" />
        <span className="rw-raffle-main">
          <small>{raffle.title}</small>
          <b>{raffle.prize.name}</b>
          {raffle.prize.ton ? (
            <span className="rw-worth">
              ≈ {num(raffle.prize.ton)} <TonIcon size={12} />
            </span>
          ) : null}
        </span>
        <span className="rw-timer">
          {open ? (
            <>
              <small>до конца</small>
              <b>
                {days > 0 ? `${days} д ` : ""}
                {clock}
              </b>
            </>
          ) : (
            <b>Завершён</b>
          )}
        </span>
      </div>

      <div className="rw-raffle-stats">
        <span>
          Билетов в игре: <b>{num(raffle.totalTickets)}</b>
        </span>
        <span>
          Участников: <b>{num(raffle.participants)}</b>
        </span>
        <span>
          Ваши билеты: <b>{num(raffle.myTickets)}</b>
          {raffle.myTickets > 0 ? ` · шанс ${num(raffle.myChance, 2)}%` : ""}
        </span>
      </div>

      {raffle.status === "drawn" ? (
        <p className={`rw-result${raffle.won ? " is-won" : ""}`}>
          {raffle.won
            ? "Вы выиграли! Подарок уже в инвентаре"
            : raffle.winnerTag
              ? `Победитель: ${raffle.winnerTag}`
              : "Никто не участвовал"}
        </p>
      ) : raffle.locked ? (
        <p className="rw-lock">Откроется с уровня «{LEVELS[raffle.minLevel]?.name}»</p>
      ) : (
        <>
          <div className="rw-enter">
            <input
              inputMode="numeric"
              placeholder="Билетов"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))}
            />
            <button type="button" disabled={busy || !open || !Number(amount)} onClick={() => void submit(Number(amount))}>
              Поставить
            </button>
          </div>
          <div className="rw-quick">
            {[100, 500, 1000].map((n) => (
              <button key={n} type="button" onClick={() => setAmount(String(n))}>
                {num(n)}
              </button>
            ))}
            <button type="button" onClick={() => setAmount(String(balance))} disabled={balance < 1}>
              Все ({num(balance)})
            </button>
          </div>
          <p className="rw-fair">Шанс равен доле ваших билетов от всех, но победитель определяется случайно, как в лотерее.</p>
        </>
      )}
      {msg ? <p className="rw-msg">{msg}</p> : null}
    </div>
  );
}

function Task({ task, onClaim }: { task: TaskDto; onClaim: (id: string) => void }) {
  const done = task.progress >= task.target;
  return (
    <div className={`rw-task${task.claimed ? " is-claimed" : ""}`}>
      <span className="rw-task-main">
        <b>{task.title}</b>
        <small>{task.text}</small>
        <span className="rw-task-bar" aria-hidden>
          <i style={{ width: `${Math.round((task.progress / task.target) * 100)}%` }} />
        </span>
        <small>
          {num(task.progress)} / {num(task.target)}
        </small>
      </span>
      <span className="rw-task-side">
        <b>+{num(task.reward)}</b>
        <small>билетов</small>
        {task.claimed ? (
          <em>Получено</em>
        ) : (
          <button type="button" disabled={!done} onClick={() => onClaim(task.id)}>
            Забрать
          </button>
        )}
      </span>
    </div>
  );
}

export function RewardsScreen({ open: available }: { open: boolean }) {
  const [data, setData] = useState<RewardsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/rewards", { cache: "no-store" });
      if (res.status === 403) {
        setUnavailable(true);
        return;
      }
      if (!res.ok) throw new Error();
      setData((await res.json()) as RewardsData);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!available) return;
    void load();
    const poll = window.setInterval(() => void load(), 20_000);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [load, available]);

  async function enter(raffleId: string, tickets: number): Promise<string> {
    try {
      const res = await fetch("/api/raffles/enter", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ raffleId, tickets }),
      });
      const body = (await res.json()) as { error?: string };
      await load();
      return res.ok ? `Поставлено билетов: ${num(tickets)}` : (ERRORS[body.error ?? ""] ?? "Не получилось");
    } catch {
      return "Сеть недоступна";
    }
  }

  async function claim(taskId: string) {
    try {
      const res = await fetch("/api/tasks/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskId }),
      });
      const body = (await res.json()) as { error?: string; reward?: number };
      setToast(res.ok ? `+${num(body.reward ?? 0)} билетов` : (ERRORS[body.error ?? ""] ?? "Не получилось"));
      await load();
    } catch {
      setToast("Сеть недоступна");
    }
    window.setTimeout(() => setToast(""), 2500);
  }

  if (!available || unavailable) {
    return (
      <section className="fade-up px-4 pb-4 pt-6 text-center">
        <h2 className="text-xl font-bold">Награды</h2>
        <p className="mx-auto mt-2 max-w-xs text-sm text-[var(--muted)]">
          Розыгрыши и задания скоро появятся. Следите за обновлениями.
        </p>
      </section>
    );
  }

  if (!data) return <p className="up-empty">{failed ? "Не удалось загрузить" : "Загрузка…"}</p>;

  const open = data.raffles.filter((r) => r.status === "open");
  const past = data.raffles.filter((r) => r.status === "drawn");
  const tasks = [...data.tasks].sort((a, b) => Number(a.claimed) - Number(b.claimed));

  return (
    <section className="fade-up rw px-4 pb-4 pt-1">
      <div className="rw-head">
        <h2 className="section-title">Награды</h2>
        <span className="rw-balance">
          <small>Ваши билеты</small>
          <b>{num(data.tickets)}</b>
        </span>
      </div>

      <h3 className="pf-sub">Розыгрыши</h3>
      {open.map((r) => (
        <Raffle key={r.id} raffle={r} balance={data.tickets} now={now} onEnter={enter} />
      ))}
      {past.map((r) => (
        <Raffle key={r.id} raffle={r} balance={data.tickets} now={now} onEnter={enter} />
      ))}

      <h3 className="pf-sub">Задания</h3>
      {tasks.map((t) => (
        <Task key={t.id} task={t} onClaim={(id) => void claim(id)} />
      ))}

      {toast ? <div className="rw-toast" role="status">{toast}</div> : null}
    </section>
  );
}
