"use client";

/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { TonIcon } from "@/components/TonIcon";
import type { Winner } from "@/lib/ratingShared";

function Avatar({ entry }: { entry: Winner }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (entry.avatarUrl && broken !== entry.avatarUrl) {
    return (
      <img
        src={entry.avatarUrl}
        alt=""
        className="rt-ava"
        referrerPolicy="no-referrer"
        onError={() => setBroken(entry.avatarUrl)}
      />
    );
  }
  return <span className="rt-ava">{Array.from(entry.nickname)[0]?.toUpperCase()}</span>;
}

export function Leaderboard({ entries }: { entries: Winner[] }) {
  return (
    <ol className="list-none">
      {entries.map((entry, i) => (
        <li key={entry.id} className={`rt-row${entry.me ? " is-me" : ""}`}>
          <b>{i + 1}</b>
          <Avatar entry={entry} />
          <span className="rt-name">{entry.nickname}</span>
          <span className="rt-spent">
            <small className="rt-cap">выиграно</small>
            <span className="rt-amt">
              {entry.totalWon.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} <TonIcon size={13} />
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
