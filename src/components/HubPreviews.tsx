"use client";

/* eslint-disable @next/next/no-img-element */

import { motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type MouseEvent } from "react";
import { NftCut } from "@/components/NftCut";

const art = (slug: string) => `/art/gifts/${slug}.webp`;

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Set on a closed tile: the scene holds one frame instead of playing. */
export const Still = createContext(false);

/** Turn a wheel or needle forward by whole turns so it stops at `angle`. */
function spinTo(current: number, angle: number, turns: number) {
  return current - (current % 360) + turns * 360 + angle;
}

function Art({ slug, className }: { slug: string; className?: string }) {
  return <img src={art(slug)} alt="" className={className} decoding="async" draggable={false} />;
}

/* —— Backdrop: rings of small symbols, as on a Telegram collectible —— */

const SYMBOLS = {
  up: "M12 3 3 13h5v8h8v-8h5L12 3Z",
  flag: "M5 2h2v20H5V2Zm3 1h11l-3 4.5 3 4.5H8V3Z",
  gem: "M6 3h12l4 6-10 12L2 9l4-6Z",
  star: "m12 2 3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7 5.8 21.2l1.4-7L2 9.4l7-.8L12 2Z",
  dot: "M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16Z",
  gift: "M3 8h18v4H3V8Zm2 5h6v8H5v-8Zm8 0h6v8h-6v-8ZM8 2c2 0 3.4 2 4 4 .6-2 2-4 4-4a2.5 2.5 0 0 1 0 5H8a2.5 2.5 0 0 1 0-5Z",
  heart: "M12 21C5 16 2 12.500 2 8.500 2 5.500 4.300 3 7.200 3c2 0 3.700 1 4.800 2.700C13.100 4 14.800 3 16.800 3 19.700 3 22 5.500 22 8.500c0 4-3 7.500-10 12.500Z",
} as const;

const RINGS = [
  { radius: 46, count: 8, size: 13, opacity: 0.3 },
  { radius: 74, count: 12, size: 11, opacity: 0.2 },
  { radius: 104, count: 16, size: 10, opacity: 0.11 },
];

export function Backdrop({ symbol }: { symbol: keyof typeof SYMBOLS }) {
  return (
    <svg className="gp-pattern" viewBox="-130 -130 260 260" aria-hidden>
      {RINGS.map((ring, r) =>
        Array.from({ length: ring.count }, (_, i) => {
          const a = ((i + (r % 2) / 2) / ring.count) * Math.PI * 2;
          const x = (Math.cos(a) * ring.radius - ring.size / 2).toFixed(2);
          const y = (Math.sin(a) * ring.radius - ring.size / 2).toFixed(2);
          return (
            <path
              key={`${r}-${i}`}
              d={SYMBOLS[symbol]}
              opacity={ring.opacity}
              transform={`translate(${x} ${y}) scale(${(ring.size / 24).toFixed(3)})`}
            />
          );
        }),
      )}
    </svg>
  );
}

export function Sparks() {
  return (
    <>
      <i className="gp-spark s1" />
      <i className="gp-spark s2" />
      <i className="gp-spark s3" />
    </>
  );
}

/* —— Upgrade: a needle decides whether the gift turns into a better one —— */

const UPGRADE_CHANCE = 28;
const ARC_SPAN = (UPGRADE_CHANCE / 100) * 360;
const ARC_START = 180 - ARC_SPAN / 2;

function arcPoint(deg: number, r: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(60 + r * Math.cos(a)).toFixed(2)} ${(60 + r * Math.sin(a)).toFixed(2)}`;
}

export function UpgradeScene() {
  const [needle, setNeedle] = useState(0);
  const [outcome, setOutcome] = useState<"idle" | "spin" | "win" | "lose">("idle");

  useEffect(() => {
    let alive = true;
    let angle = 0;
    async function loop() {
      while (alive) {
        setOutcome("idle");
        await wait(900);
        if (!alive) return;
        const win = Math.random() < 0.45;
        // Stay a few degrees clear of the arc's edges so the result reads at a glance.
        const land = win
          ? ARC_START + 6 + Math.random() * (ARC_SPAN - 12)
          : (ARC_START + ARC_SPAN + 8 + Math.random() * (360 - ARC_SPAN - 16)) % 360;
        angle = spinTo(angle, land, 3);
        setOutcome("spin");
        setNeedle(angle);
        await wait(2500);
        if (!alive) return;
        setOutcome(win ? "win" : "lose");
        await wait(1900);
      }
    }
    void loop();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className={`gp-upg is-${outcome}`} aria-hidden>
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="52" className="gp-upg-track" />
        <circle cx="60" cy="60" r="52" className="gp-upg-ticks" />
        <path
          className="gp-upg-arc"
          d={`M ${arcPoint(ARC_START, 52)} A 52 52 0 0 1 ${arcPoint(ARC_START + ARC_SPAN, 52)}`}
        />
        <g className="gp-upg-needle" style={{ transform: `rotate(${needle}deg)` }}>
          {/* Stays inside the ring: its outer edge is 58.5 from the centre. */}
          <polygon points="60,18 52,4 68,4" />
        </g>
      </svg>
      <div className="gp-upg-core">
        <NftCut slug="nekohelmet" nftId={128} animated className="gp-upg-gift is-source" />
        <NftCut slug="swisswatch" nftId={12} className="gp-upg-gift is-target" />
      </div>
      <b className="gp-upg-pct">{UPGRADE_CHANCE}%</b>
      <Sparks />
    </div>
  );
}

/* —— Race: three gifts run to the flag —— */

const RUNNERS = ["plushpepe", "resistancedog", "scaredcat"];

export function RaceScene() {
  const still = useContext(Still);
  const [progress, setProgress] = useState(still ? [0.86, 0.64, 0.45] : [0, 0, 0]);
  const [winner, setWinner] = useState<number | null>(null);

  useEffect(() => {
    if (still) return;
    let alive = true;
    let raf = 0;
    let start = 0;
    let duration = 0;
    let holdUntil = 0;
    let target = 0;
    let bias = [1, 1, 1];

    function begin() {
      start = performance.now();
      duration = 4800 + Math.random() * 2200;
      target = Math.floor(Math.random() * 3);
      bias = [0, 1, 2].map((i) => (i === target ? 1 : 0.74 + Math.random() * 0.18));
      holdUntil = 0;
      setWinner(null);
      setProgress([0, 0, 0]);
    }

    function tick(now: number) {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      if (holdUntil) {
        if (now >= holdUntil) begin();
        return;
      }
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      // Runners trade the lead on the way; the wobble dies out before the finish.
      setProgress(
        bias.map((b, i) => {
          const surge = Math.sin(t * 9 + i * 2.1) * 0.07 * (1 - t);
          return Math.max(0, Math.min(1, t * b + surge * Math.min(1, t * 4)));
        }),
      );
      if (t >= 1) {
        setWinner(target);
        holdUntil = now + 1800;
      }
    }

    begin();
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [still]);

  return (
    <div className="gp-race" aria-hidden>
      <span className="gp-race-finish" />
      {RUNNERS.map((slug, i) => (
        <div key={slug} className={`gp-race-lane${winner === i ? " is-win" : ""}`}>
          <span
            className={`gp-race-runner${winner === null && !still ? " is-running" : ""}`}
            style={{ left: `calc((100% - 40px) * ${progress[i]})` }}
          >
            {/* The cat is drawn facing left; turn it towards the finish. */}
            <Art slug={slug} className={slug === "scaredcat" ? "is-flipped" : undefined} />
          </span>
        </div>
      ))}
    </div>
  );
}

/* —— Mines: tiles flip to gifts until a skull turns up —— */

const MINE_PRIZES = ["diamondring", "astralshard", "preciouspeach", "heartlocket"];

export function MinesScene({ onCrack }: { onCrack: (cracked: boolean) => void }) {
  const still = useContext(Still);
  const [opened, setOpened] = useState<Record<number, string>>(
    still ? { 0: "diamondring", 1: "astralshard", 2: "bomb", 4: "heartlocket", 6: "preciouspeach" } : {},
  );
  const bombRef = useRef(4);
  const countRef = useRef(0);
  const crackedRef = useRef(false);

  const reset = useCallback(() => {
    bombRef.current = Math.floor(Math.random() * 9);
    countRef.current = 0;
    crackedRef.current = false;
    setOpened({});
    onCrack(false);
  }, [onCrack]);

  const reveal = useCallback(
    (idx: number, boom: boolean) => {
      const prize = boom ? "bomb" : MINE_PRIZES[countRef.current % MINE_PRIZES.length]!;
      setOpened((prev) => ({ ...prev, [idx]: prize }));
      if (boom) {
        crackedRef.current = true;
        onCrack(true);
      }
    },
    [onCrack],
  );

  useEffect(() => {
    if (still) return;
    let alive = true;
    async function demo() {
      while (alive) {
        reset();
        await wait(800);
        const order = [...Array(9).keys()].sort(() => Math.random() - 0.5);
        for (const idx of order) {
          if (!alive || crackedRef.current) break;
          await wait(520 + Math.random() * 280);
          if (!alive) return;
          countRef.current += 1;
          reveal(idx, idx === bombRef.current && countRef.current >= 2);
        }
        await wait(1800);
      }
    }
    void demo();
    return () => {
      alive = false;
    };
  }, [reset, reveal, still]);

  function openTile(e: MouseEvent, idx: number) {
    e.stopPropagation();
    e.preventDefault();
    if (crackedRef.current || opened[idx]) return;
    countRef.current += 1;
    reveal(idx, idx === bombRef.current || countRef.current >= 4);
  }

  return (
    <div className="gp-mines">
      {Array.from({ length: 9 }, (_, i) => {
        const kind = opened[i];
        return (
          // A span, not a button: the whole plate is already one.
          <span
            key={i}
            className={`gp-mine${kind ? (kind === "bomb" ? " is-bomb" : " is-open") : ""}`}
            onClick={(e) => openTile(e, i)}
          >
            {kind ? <Art slug={kind === "bomb" ? "electricskull" : kind} /> : null}
          </span>
        );
      })}
    </div>
  );
}

/* —— Spins: a lit wheel with eight gifts —— */

const WHEEL = [
  "lolpop",
  "toybear",
  "evileye",
  "lovepotion",
  "stellarrocket",
  "diamondring",
  "kissedfrog",
  "crystalball",
];

export function SpinsScene() {
  const still = useContext(Still);
  const [rot, setRot] = useState(0);
  const [hit, setHit] = useState<number | null>(null);

  useEffect(() => {
    if (still) return;
    let alive = true;
    let angle = 0;
    async function loop() {
      while (alive) {
        setHit(null);
        await wait(500);
        if (!alive) return;
        const prize = Math.floor(Math.random() * WHEEL.length);
        angle = spinTo(angle, (360 - (prize * 360) / WHEEL.length) % 360, 4);
        setRot(angle);
        await wait(3100);
        if (!alive) return;
        setHit(prize);
        await wait(1800);
      }
    }
    void loop();
    return () => {
      alive = false;
    };
  }, [still]);

  return (
    <div className={`gp-spins${hit === null ? "" : " is-hit"}`} aria-hidden>
      <div className="gp-spins-wheel" style={{ transform: `rotate(${rot}deg)` }}>
        {WHEEL.map((slug, i) => (
          <span key={slug} style={{ transform: `rotate(${i * 45}deg) translateY(-42px)` }}>
            <Art slug={slug} />
          </span>
        ))}
      </div>
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} className="gp-spins-bulb" style={{ transform: `rotate(${i * 30 + 15}deg) translateY(-62px)` }} />
      ))}
      <b className="gp-spins-pointer" />
      <span className="gp-spins-hub">
        {hit === null ? <em>★</em> : <Art slug={WHEEL[hit]!} />}
      </span>
    </div>
  );
}

/* —— Plinko: the ball hops down the pegs into a multiplier —— */

const MULTS = ["×0.5", "×1", "×2", "×5", "×10", "×2", "×1", "×0.5"];
/** Seven rows of bounces give eight places to land, one per multiplier. */
const PEG_ROWS = MULTS.length - 1;
const rowY = (row: number) => 13 + row * 13.5;
/** Ball radius plus peg radius, in pixels. */
const CONTACT = 7;
const START_Y = -6;
const SLOT_Y = 113;
const FALL_MS = 380;
const HOP_MS = 270;
const LAST_MS = 340;
/** Upward speed off a peg, pixels per hop. */
const KICK = 14;

/** Left (-1) or right (+1) off each peg; the number of rights is the slot. */
function bounces(slot: number) {
  const dirs: number[] = Array.from({ length: PEG_ROWS }, (_, i) => (i < slot ? 1 : -1));
  for (let i = dirs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [dirs[i], dirs[j]] = [dirs[j]!, dirs[i]!];
  }
  return dirs;
}

/**
 * The ball centre `ms` into a drop. `x` counts half peg spacings from the
 * middle; `peg` is the last one struck, as "row:x".
 */
function ballAt(dirs: number[], ms: number) {
  if (ms < FALL_MS) {
    const t = ms / FALL_MS;
    return { x: 0, y: START_Y + (rowY(0) - CONTACT - START_Y) * t * t, peg: "", done: false };
  }
  const last = PEG_ROWS - 1;
  const row = Math.min(last, Math.floor((ms - FALL_MS) / HOP_MS));
  const t = Math.min(1, (ms - FALL_MS - row * HOP_MS) / (row === last ? LAST_MS : HOP_MS));
  const x = dirs.slice(0, row).reduce((sum, dir) => sum + dir, 0);
  const y = rowY(row) - CONTACT;
  const drop = (row === last ? SLOT_Y : rowY(row + 1) - CONTACT) - y;
  return {
    // sideways fast at first, so the ball clears the peg it just struck
    x: x + dirs[row]! * (1 - Math.pow(1 - t, 1.6)),
    y: y - KICK * t + (drop + KICK) * t * t,
    peg: `${row}:${x}`,
    done: row === last && t >= 1,
  };
}

export function PlinkoScene() {
  const still = useContext(Still);
  const [peg, setPeg] = useState("");
  const [hit, setHit] = useState<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (still) return;
    let raf = 0;
    let timer = 0;

    function drop() {
      const slot = Math.floor(Math.random() * MULTS.length);
      const dirs = bounces(slot);
      let started = 0;
      setHit(null);
      setPeg("");
      const tick = (now: number) => {
        if (!started) started = now;
        const at = ballAt(dirs, now - started);
        const half = (boardRef.current?.clientWidth ?? 0) / (MULTS.length * 2);
        if (ballRef.current) {
          ballRef.current.style.transform = `translate(${at.x * half}px, ${at.y}px)`;
        }
        setPeg(at.peg);
        if (!at.done) {
          raf = requestAnimationFrame(tick);
          return;
        }
        setHit(slot);
        timer = window.setTimeout(drop, 1100);
      };
      raf = requestAnimationFrame(tick);
    }

    drop();
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [still]);

  return (
    <div ref={boardRef} className="gp-plinko" aria-hidden>
      {Array.from({ length: PEG_ROWS }, (_, row) =>
        Array.from({ length: row + 3 }, (_, i) => {
          const x = 2 * i - (row + 2);
          return (
            <i
              key={`${row}:${x}`}
              className={`gp-peg${peg === `${row}:${x}` ? " is-hit" : ""}`}
              style={{ left: `${50 + x * (50 / MULTS.length)}%`, top: rowY(row) }}
            />
          );
        }),
      )}
      <span ref={ballRef} className="gp-plinko-ball" />
      <div className="gp-plinko-mults">
        {MULTS.map((mult, i) => (
          <b key={i} data-mult={mult} className={hit === i ? "is-hit" : ""}>
            {mult}
          </b>
        ))}
      </div>
    </div>
  );
}

/* —— Cases: the box opens and a different gift comes out —— */

const CASE_PRIZES = ["homemadecake", "lovepotion", "plushpepe", "genielamp", "swisswatch"];

export function CasesScene() {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    async function loop() {
      while (alive) {
        await wait(800);
        if (!alive) return;
        setOpen(true);
        await wait(1900);
        if (!alive) return;
        setOpen(false);
        await wait(450);
        if (!alive) return;
        setIndex((i) => (i + 1) % CASE_PRIZES.length);
      }
    }
    void loop();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className={`gp-case${open ? " is-open" : ""}`} aria-hidden>
      <span className="gp-rays" />
      <Art slug={CASE_PRIZES[index]!} className="gp-case-prize" />
      <svg viewBox="0 0 100 100" className="gp-case-box">
        <g className="gp-case-body">
          <rect x="18" y="56" width="64" height="40" rx="6" fill="#ff5d8f" />
          <rect x="18" y="56" width="64" height="10" fill="#d93670" />
          <rect x="44" y="56" width="12" height="40" fill="#ffd23f" />
          <rect x="18" y="86" width="64" height="10" rx="6" fill="#c92c62" opacity="0.55" />
        </g>
        <g className="gp-case-lid">
          <path d="M50 42C38 24 22 32 33 42ZM50 42C62 24 78 32 67 42Z" fill="#ffd23f" />
          <rect x="13" y="42" width="74" height="17" rx="5" fill="#ff7aa6" />
          <rect x="44" y="42" width="12" height="17" fill="#ffe27a" />
        </g>
      </svg>
      <Sparks />
    </div>
  );
}

/* —— Gifts: a collectible with a few others floating round it —— */

export function GiftsScene() {
  const still = useContext(Still);
  return (
    <div className="gp-gifts" aria-hidden>
      <span className="gp-rays" />
      <NftCut slug="heartlocket" nftId={64} animated={!still} className="gp-gifts-hero" />
      <Art slug="diamondring" className="gp-gifts-orbit a" />
      <Art slug="preciouspeach" className="gp-gifts-orbit b" />
      <Art slug="signetring" className="gp-gifts-orbit c" />
      <Sparks />
    </div>
  );
}
