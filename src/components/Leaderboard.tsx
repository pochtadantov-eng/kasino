"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { TonIcon } from "@/components/TonIcon";
import { LEADERBOARD_DEFAULT_LIMIT, type LeaderboardEntry } from "@/lib/leaderboardShared";

function Avatar({ entry }: { entry: LeaderboardEntry }) {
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

export function Leaderboard({ limit = LEADERBOARD_DEFAULT_LIMIT }: { limit?: number }) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const res = await fetch(`/api/leaderboard?limit=${limit}`, { cache: "no-store", signal: abort.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { entries: LeaderboardEntry[] };
        setEntries(data.entries);
      } catch {
        // keeps what is already shown
      }
    }
    void load();
    return () => abort.abort();
  }, [limit]);

  return (
    <ol className="list-none px-4">
      {entries.map((entry, i) => (
        <li key={entry.id} className="rt-row">
          <b>{i + 1}</b>
          <Avatar entry={entry} />
          <span className="rt-name">{entry.nickname}</span>
          <span className="rt-spent">
            {entry.totalWon.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} <TonIcon size={13} />
          </span>
        </li>
      ))}
    </ol>
  );
}
