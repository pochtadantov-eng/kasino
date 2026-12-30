"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState, type CSSProperties } from "react";
import { Leaderboard } from "@/components/Leaderboard";
import { NftCut } from "@/components/NftCut";
import { TonCoin } from "@/components/TonCoin";
import { TonIcon } from "@/components/TonIcon";
import { PRIZE_TIERS, formatCountdown, nextDrawEnd, prizeFor, type PrizeTier, type Rating, type RatingRow } from "@/lib/ratingShared";
import { lastAnswer, loadScreen } from "@/lib/screenData";

const MEDALS = ["gold", "silver", "bronze"] as const;

const ton = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });

function Avatar({ row }: { row: RatingRow | undefined }) {
  const [broken, setBroken] = useState(false);
  if (row?.photoUrl && !broken) {
    return <img src={row.photoUrl} alt="" className="rt-ava" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
  }
  return <span className={`rt-ava${row ? "" : " is-free"}`}>{row ? Array.from(row.name)[0]?.toUpperCase() : "?"}</span>;
}

/** The collectible the still pictures in /art/gifts were cut from. */
const PRIZE_NFT = 7;

function Prize({ tier }: { tier: PrizeTier }) {
  if (!tier.slug) return <TonCoin className="rt-prize" />;
  return (
    <NftCut
      slug={tier.slug}
      nftId={PRIZE_NFT}
      animated
      className="rt-prize"
      // shown until the animation arrives
      style={{ "--still": `url(/art/gifts/${tier.slug}.webp)` } as CSSProperties}
    />
  );
}

function Spent({ value }: { value: number }) {
  return (
    <span className="rt-spent">
      <small className="rt-cap">потрачено</small>
      <span className="rt-amt">
        {ton(value)} <TonIcon size={13} />
      </span>
    </span>
  );
}

/** What the prize gift costs now; nothing when the market did not answer. */
function Price({ tier, prices }: { tier: PrizeTier; prices: Rating["prices"] }) {
  const value = tier.slug ? prices[tier.slug] : undefined;
  if (!value) return null;
  return (
    <span className="rt-price">
      <small className="rt-cap">приз</small>
      <span className="rt-amt">
        {Math.round(value).toLocaleString("ru-RU")} <TonIcon size={12} />
      </span>
    </span>
  );
}

function Step({ place, row, prices }: { place: number; row: RatingRow | undefined; prices: Rating["prices"] }) {
  const tier = prizeFor(place)!;
  return (
    <div className={`rt-step is-${MEDALS[place - 1]}${row?.me ? " is-me" : ""}`}>
      <b className="rt-medal">{place}</b>
      <Prize tier={tier} />
      <span className="rt-prize-name">{tier.name}</span>
      <Price tier={tier} prices={prices} />
      <Avatar row={row} />
      <span className="rt-name">{row ? row.name : "Свободно"}</span>
      {row ? <Spent value={row.spent} /> : <span className="rt-spent"><span className="rt-amt">—</span></span>}
    </div>
  );
}

function DrawTimer() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(nextDrawEnd(Date.now()) - Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (left === null) return null;
  const { days, clock } = formatCountdown(left);
  return (
    <div className="rt-timer">
      <span>До конца еженедельного розыгрыша</span>
      <b>
        {days > 0 ? `${days} д ` : ""}
        {clock}
      </b>
    </div>
  );
}

export function RatingScreen() {
  const [data, setData] = useState<Rating | null>(() => lastAnswer<Rating>("/api/rating")?.data ?? null);
  const [failed, setFailed] = useState(false);
  const [list, setList] = useState<"spent" | "won">("spent");

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const { ok, data: next } = await loadScreen<Rating>("/api/rating");
        if (!ok) throw new Error();
        if (alive) {
          setData(next);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const at = (place: number) => data?.rows[place - 1];

  return (
    <section className="fade-up px-4 pb-4 pt-1">
      <h2 className="section-title">Битва за 1 место</h2>

      <DrawTimer />

      <div className="acc-tabs rt-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={list === "spent"} onClick={() => setList("spent")}>
          По тратам
        </button>
        <button type="button" role="tab" aria-selected={list === "won"} onClick={() => setList("won")}>
          По выигрышам
        </button>
      </div>

      {!data ? (
        <p className="up-empty">{failed ? "Не удалось загрузить" : "Загрузка…"}</p>
      ) : list === "won" ? (
        data.winners.length ? (
          <Leaderboard entries={data.winners} />
        ) : (
          <p className="up-empty">Пока пусто</p>
        )
      ) : (
        <>
          <div className="rt-podium">
            <Step place={2} row={at(2)} prices={data.prices} />
            <Step place={1} row={at(1)} prices={data.prices} />
            <Step place={3} row={at(3)} prices={data.prices} />
          </div>

          <div className="rt-me">
            <span>{data.me.place ? `Ваше место: ${data.me.place}` : "Вы пока не в рейтинге"}</span>
            <Spent value={data.me.spent} />
          </div>

          {PRIZE_TIERS.slice(3).map((tier) => {
            const taken = data.rows.filter((r) => r.place >= tier.from && r.place <= tier.to);
            const free = tier.from + taken.length;
            return (
              <div key={tier.from} className="rt-tier">
                <div className="rt-tier-head">
                  <Prize tier={tier} />
                  <span>
                    <b>
                      {tier.from}–{tier.to} место
                    </b>
                    <small>{tier.name}</small>
                  </span>
                  <Price tier={tier} prices={data.prices} />
                </div>
                {taken.map((row) => (
                  <div key={row.place} className={`rt-row${row.me ? " is-me" : ""}`}>
                    <b>{row.place}</b>
                    <Avatar row={row} />
                    <span className="rt-name">{row.name}</span>
                    <Spent value={row.spent} />
                  </div>
                ))}
                {free <= tier.to ? (
                  <p className="rt-free">{free === tier.to ? `Место ${free} свободно` : `Места ${free}–${tier.to} свободны`}</p>
                ) : null}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
