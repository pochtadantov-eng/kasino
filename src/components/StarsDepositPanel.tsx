"use client";

import { useEffect, useId, useState } from "react";
import { Backdrop, Sparks } from "@/components/HubPreviews";
import { LimitDialog } from "@/components/LimitDialog";
import { DEPOSIT_LIMITS } from "@/lib/limits";

const PACKS = [50, 100, 250, 500, 1000];
const { min: MIN_STARS, max: MAX_STARS } = DEPOSIT_LIMITS.stars;
const STAR = "m50 6 12.500 27.500 30 3.500-22.200 20.500 6 29.700L50 72.300 23.700 87.200l6-29.700L7.500 37l30-3.500L50 6Z";

function BigStar({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#fff3a6" />
          <stop offset="0.5" stopColor="#ffc21a" />
          <stop offset="1" stopColor="#f08000" />
        </linearGradient>
      </defs>
      <path d={STAR} transform="translate(0 5)" fill="#9a4b00" stroke="#6b3200" strokeWidth="6" strokeLinejoin="round" />
      <path d={STAR} fill={`url(#${id})`} stroke="#6b3200" strokeWidth="6" strokeLinejoin="round" />
      <path d="M31 41 41 39.500 49 22" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
    </svg>
  );
}

export function StarsDepositPanel({
  live,
  onDeposit,
}: {
  live: boolean;
  onDeposit: (amount: number) => void;
}) {
  const [pack, setPack] = useState<number | "custom">(250);
  const [custom, setCustom] = useState("");
  const amount = pack === "custom" ? Number(custom) : pack;
  const valid = Number.isInteger(amount) && amount >= MIN_STARS && amount <= MAX_STARS;
  const over = amount > MAX_STARS;
  const [tonPerStar, setTonPerStar] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void fetch("/api/rates")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data?.stars) setTonPerStar(data.stars.tonPerStar);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div>
      <div className="wl-hero is-stars">
        <Backdrop symbol="star" />
        <Sparks />
        <BigStar className="wl-hero-art" />
        <b className="wl-hero-sum">{valid ? amount : "—"}</b>
        <span className="wl-hero-sub">
          {valid && tonPerStar ? `≈ ${(amount * tonPerStar).toFixed(2)} TON на баланс` : "Telegram Stars"}
        </span>
      </div>

      <div className="wl-packs">
        {PACKS.map((value, i) => (
          <button
            key={value}
            type="button"
            className={`wl-pack${pack === value ? " is-on" : ""}`}
            onClick={() => setPack(value)}
          >
            <span className="wl-pile" data-count={i + 1}>
              {Array.from({ length: i + 1 }, (_, n) => (
                <BigStar key={n} />
              ))}
            </span>
            <b>{value}</b>
          </button>
        ))}
        <button
          type="button"
          className={`wl-pack${pack === "custom" ? " is-on" : ""}`}
          onClick={() => setPack("custom")}
        >
          <span className="wl-pile wl-pile-own">✎</span>
          <b>Своя</b>
        </button>
      </div>

      {pack === "custom" ? (
        <label className="wl-field">
          <input
            inputMode="numeric"
            autoFocus
            placeholder={`от ${MIN_STARS} до ${MAX_STARS}`}
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 7))}
          />
          <span>★</span>
        </label>
      ) : null}

      <button type="button" className="wl-pay is-stars" disabled={!valid} onClick={() => onDeposit(amount)}>
        {valid ? `Пополнить ${amount} ★` : "Введите сумму"}
      </button>
      <p className="wl-hint">
        {live ? "Оплата в Telegram, звёзды сразу зачислятся в TON" : "Демо-пополнение Stars"}
        <br />
        Курс обновляется раз в 12 часов
      </p>
      {over ? (
        <LimitDialog
          max={`${MAX_STARS.toLocaleString("ru-RU")} ★`}
          onAccept={() => setCustom(String(MAX_STARS))}
          onDecline={() => setCustom("")}
        />
      ) : null}
    </div>
  );
}
