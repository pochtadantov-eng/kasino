"use client";

/** Preview of the rating's look for the operator: placeholder players, nothing is read or saved. */

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { TonIcon } from "@/components/TonIcon";

const COUNT = 100;

type DemoRow = { n: number; total: number; at: number; flash: number };

const start = (): DemoRow[] =>
  Array.from({ length: COUNT }, (_, i) => ({ n: i + 1, total: (COUNT - i) * 10, at: Date.now() - i * 60_000, flash: 0 }));

const byTotal = (a: DemoRow, b: DemoRow) => b.total - a.total || a.n - b.n;

/** One of places 2–8 gets more, so the move happens where it can be seen. */
function step(rows: DemoRow[]): DemoRow[] {
  const moved = [...rows].sort(byTotal)[1 + Math.floor(Math.random() * 7)]!;
  const add = (1 + Math.floor(Math.random() * 4)) * 10;
  return rows.map((r) => (r.n === moved.n ? { ...r, total: r.total + add, at: Date.now(), flash: r.flash + 1 } : r));
}

export function RatingDemo() {
  const [rows, setRows] = useState(start);

  useEffect(() => {
    const timer = window.setInterval(() => setRows(step), 1800);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div>
      <p className="rd-badge">ДЕМО · видите только вы · игроки и суммы ненастоящие</p>
      <h3 className="rd-title">Топ игроков</h3>
      <div className="rd-head">
        <span>Сумма депозитов</span>
      </div>
      <ol className="rd-list">
        {[...rows].sort(byTotal).map((row, i) => (
          <motion.li key={row.n} layout="position" transition={{ duration: 0.6, ease: [0.22, 0.8, 0.24, 1] }} className={`rd-row is-place-${i + 1}`}>
            {/* a new key replays the highlight */}
            {row.flash ? <i key={row.flash} className="rd-flash" aria-hidden /> : null}
            <b className="rd-place">{i + 1}</b>
            <span className="rd-ava" style={{ background: `hsl(${(row.n * 47) % 360} 55% 42%)` }}>
              {row.n}
            </span>
            <span className="rd-name">Игрок {row.n}</span>
            <span className="rd-sum">
              {row.total.toLocaleString("ru-RU")} <TonIcon size={13} />
            </span>
            <span className="rd-time">{new Date(row.at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
