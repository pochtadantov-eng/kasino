"use client";

import { useEffect, useState } from "react";
import { TonIcon } from "@/components/TonIcon";
import { levelFor, levelProgress, LEVELS, TICKETS_PER_STEP, DEPOSIT_STEP_TON, VIP_MIN_LEVEL } from "@/lib/levels";
import type { ProfileData } from "@/lib/rewardsShared";

const num = (n: number, digits = 2) => n.toLocaleString("ru-RU", { maximumFractionDigits: digits });

function Stat({ label, value, ton }: { label: string; value: string; ton?: boolean }) {
  return (
    <div className="pf-stat">
      <span className="pf-stat-label">{label}</span>
      <b>
        {value}
        {ton ? <TonIcon size={14} /> : null}
      </b>
    </div>
  );
}

export function ProfileScreen({ onOpenAdmin, onOpenRewards }: { onOpenAdmin: () => void; onOpenRewards: () => void }) {
  const [data, setData] = useState<ProfileData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        if (!res.ok) throw new Error();
        const body = (await res.json()) as { profile: ProfileData };
        if (alive) {
          setData(body.profile);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 20_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  if (!data) return <p className="up-empty">{failed ? "Не удалось загрузить" : "Загрузка…"}</p>;

  const level = levelFor(data.wagered);
  const next = LEVELS[level.index + 1] ?? null;
  const progress = levelProgress(data.wagered);

  return (
    <section className="fade-up pf px-4 pb-4 pt-1">
      <h2 className="section-title">Профиль</h2>

      <div className="pf-card" style={{ "--lv": level.color } as React.CSSProperties}>
        <div className="pf-card-top">
          <span className="pf-badge">{level.name}</span>
          <span className="pf-name">{data.name}</span>
        </div>
        <div className="pf-bar" aria-hidden>
          <i style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <p className="pf-next">
          {next ? (
            <>
              До уровня «{next.name}»: осталось поставить {num(Math.max(0, next.from - data.wagered))} <TonIcon size={12} />
            </>
          ) : (
            "Высший уровень достигнут"
          )}
        </p>
      </div>

      <div className="pf-grid">
        <Stat label="Пополнено" value={num(data.deposited)} ton />
        <Stat label="Выиграно" value={num(data.won)} ton />
        <Stat label="Поставлено" value={num(data.wagered)} ton />
        <Stat label="Игр сыграно" value={num(data.bets, 0)} />
        <Stat
          label="Выведено подарков"
          value={`${num(data.withdrawnGifts, 0)}${data.pendingWithdrawals ? ` (+${data.pendingWithdrawals} в обработке)` : ""}`}
        />
        <Stat label="Билеты" value={num(data.tickets, 0)} />
      </div>

      <button type="button" className="pf-row" onClick={onOpenRewards}>
        <span>
          <b>Билеты и розыгрыши</b>
          <small>
            {TICKETS_PER_STEP} билетов за каждые {DEPOSIT_STEP_TON} TON пополнения · до следующих: {num(data.nextTicketsIn)} TON
          </small>
        </span>
        <span aria-hidden>›</span>
      </button>

      <h3 className="pf-sub">Уровни</h3>
      <div className="pf-levels">
        {LEVELS.map((l) => (
          <div
            key={l.index}
            className={`pf-level${l.index === level.index ? " is-now" : ""}${l.index < level.index ? " is-done" : ""}`}
            style={{ "--lv": l.color } as React.CSSProperties}
          >
            <span className="pf-dot" aria-hidden />
            <span className="pf-level-main">
              <b>{l.name}</b>
              <small>
                {l.to === null ? `от ${num(l.from, 0)} TON` : `${num(l.from, 0)}–${num(l.to, 0)} TON`}
              </small>
            </span>
            <span className="pf-level-perks">
              {l.index === level.index ? "текущий" : l.index < level.index ? "получено" : "🔒"}
              <small>
                {l.reward ? `+${num(l.reward, 0)} билетов` : "старт"}
                {l.ticketBonus ? ` · +${l.ticketBonus}% к билетам за депозит` : ""}
                {l.index >= VIP_MIN_LEVEL ? " · VIP-розыгрыши" : ""}
              </small>
            </span>
          </div>
        ))}
      </div>
      <p className="pf-note">
        Уровень растёт от суммы всех ваших ставок в TON, включая кейсы и апгрейды. За каждый новый уровень один раз
        начисляются билеты, бонус увеличивает билеты за пополнения, а с уровня «Золото» открываются VIP-розыгрыши.
      </p>

      {data.isAdmin ? (
        <button type="button" className="pf-row is-admin" onClick={onOpenAdmin}>
          <span>
            <b>Админ-панель</b>
            <small>Только для операторов</small>
          </span>
          <span aria-hidden>›</span>
        </button>
      ) : null}
    </section>
  );
}
