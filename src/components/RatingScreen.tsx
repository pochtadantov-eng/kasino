"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { GiftCut } from "@/components/NftCut";
import { TonCoin } from "@/components/TonCoin";
import { TonIcon } from "@/components/TonIcon";
import { PRIZE_TIERS, prizeFor, type PrizeTier, type Rating, type RatingRow } from "@/lib/ratingShared";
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

function Prize({ tier }: { tier: PrizeTier }) {
  return tier.slug ? <GiftCut slug={tier.slug} className="rt-prize" /> : <TonCoin className="rt-prize" />;
}

function Spent({ value }: { value: number }) {
  return (
    <span className="rt-spent">
      {ton(value)} <TonIcon size={13} />
    </span>
  );
}

/** What the prize gift costs now; nothing when the market did not answer. */
function Price({ tier, prices }: { tier: PrizeTier; prices: Rating["prices"] }) {
  const value = tier.slug ? prices[tier.slug] : undefined;
  if (!value) return null;
  return (
    <span className="rt-price">
      {Math.round(value).toLocaleString("ru-RU")} <TonIcon size={12} />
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
      {row ? <Spent value={row.spent} /> : <span className="rt-spent">—</span>}
    </div>
  );
}

export function RatingScreen() {
  const [data, setData] = useState<Rating | null>(() => lastAnswer<Rating>("/api/rating")?.data ?? null);
  const [failed, setFailed] = useState(false);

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

      {!data ? (
        <p className="up-empty">{failed ? "Не удалось загрузить" : "Загрузка…"}</p>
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
