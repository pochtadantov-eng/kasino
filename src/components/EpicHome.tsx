"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { motion, type Variants } from "framer-motion";
import { LiveWinsRail } from "@/components/LiveWinsRail";

const gridVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.08 },
  },
};

const plateVariants: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.92 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 260, damping: 22 },
  },
};

const plateHover = { y: -4, scale: 1.02 };
const plateTap = { scale: 0.97 };
const plateSpring = { type: "spring" as const, stiffness: 320, damping: 22 };

type GameId = "slots" | "roulette" | "dice";

const UPGRADE_SRC = "https://nft.fragment.com/gift/nekohelmet-128.large.jpg";
const UPGRADE_DST = "https://nft.fragment.com/gift/swisswatch-12.large.jpg";
const CASE_GIFT = "https://nft.fragment.com/gift/homemadecake-88.large.jpg";
const RING_GIFT = "https://nft.fragment.com/gift/heartlocket-64.large.jpg";

const PEPE = "https://nft.fragment.com/gift/plushpepe-1.large.jpg";
const REDO = "https://nft.fragment.com/gift/resistancedog-1.large.jpg";
const CAT = "https://nft.fragment.com/gift/scaredcat-1.large.jpg";

const SPIN_PRIZES = [
  "https://nft.fragment.com/gift/lolpop-12.large.jpg",
  "https://nft.fragment.com/gift/toybear-12.large.jpg",
  "https://nft.fragment.com/gift/evileye-12.large.jpg",
  "https://nft.fragment.com/gift/lovepotion-12.large.jpg",
  "https://nft.fragment.com/gift/stellarrocket-12.large.jpg",
  "https://nft.fragment.com/gift/diamondring-12.large.jpg",
  "https://nft.fragment.com/gift/kissedfrog-12.large.jpg",
  "https://nft.fragment.com/gift/crystalball-12.large.jpg",
];

const PLINKO_MULTS = ["×0.5", "×1", "×2", "×5", "×10", "×2", "×1", "×0.5"];

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function GiftImg({ src, className }: { src: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={className} loading="lazy" decoding="async" />
  );
}

function UpgradePreview() {
  const [needle, setNeedle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [outcome, setOutcome] = useState<"idle" | "win" | "lose">("idle");
  const chance = 28;

  useEffect(() => {
    let alive = true;

    async function loop() {
      while (alive) {
        setOutcome("idle");
        setSpinning(false);
        setNeedle((n) => n % 360);
        await wait(650);
        if (!alive) return;
        const win = Math.random() < 0.45;
        const land = win
          ? 180 - chance / 2 + Math.random() * chance
          : Math.random() < 0.5
            ? Math.random() * (180 - chance / 2 - 10)
            : 180 + chance / 2 + 10 + Math.random() * (180 - chance / 2 - 10);
        const turns = 2 + Math.floor(Math.random() * 2);
        setSpinning(true);
        setNeedle(turns * 360 + land);
        await wait(2400);
        if (!alive) return;
        setSpinning(false);
        setOutcome(win ? "win" : "lose");
        await wait(1500);
      }
    }

    void loop();
    return () => {
      alive = false;
    };
  }, []);

  const span = (chance / 100) * 360;
  const start = 180 - span / 2;
  const r = 40;
  const cx = 50;
  const cy = 50;
  const toRad = (d: number) => ((d - 90) * Math.PI) / 180;
  const a0 = toRad(start);
  const a1 = toRad(start + span);
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const greenPath = `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;

  return (
    <div
      className={`epic-upg-preview${outcome === "lose" ? " is-lose" : ""}${
        outcome === "win" ? " is-win" : ""
      }`}
    >
      <svg viewBox="0 0 100 100" className="epic-upg-svg" aria-hidden>
        <circle cx="50" cy="50" r="40" className="epic-upg-track" />
        <path d={greenPath} className="epic-upg-green" />
        <g
          className={`epic-upg-needle${spinning ? " is-spinning" : ""}`}
          style={{
            transform: `rotate(${needle}deg)`,
            transformOrigin: "50px 50px",
            transitionDuration: spinning ? "2.3s" : "0.25s",
          }}
        >
          <line x1="50" y1="58" x2="50" y2="18" />
          <polygon points="50,12 46,22 54,22" />
          <circle cx="50" cy="50" r="4" />
        </g>
      </svg>
      <div className="epic-upg-core">
        <GiftImg src={UPGRADE_SRC} className="epic-upg-gift" />
        {outcome === "win" ? (
          <GiftImg src={UPGRADE_DST} className="epic-upg-gift is-target" />
        ) : null}
        {outcome === "lose" ? <span className="epic-upg-bust">×</span> : null}
        {outcome === "idle" && !spinning ? (
          <span className="epic-upg-pct">{chance}%</span>
        ) : null}
      </div>
    </div>
  );
}

function RacePreview() {
  const runners = [
    { id: "pepe", src: PEPE },
    { id: "redo", src: REDO },
    { id: "cat", src: CAT },
  ] as const;
  const [progress, setProgress] = useState([8, 8, 8]);
  const [winner, setWinner] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    let raf = 0;
    let start = 0;
    let duration = 5200;
    let targetWinner = 0;
    let phase: "run" | "hold" = "run";
    let holdUntil = 0;
    const bias = [1, 1, 1];

    function beginRace() {
      start = performance.now();
      duration = 5000 + Math.random() * 2500;
      targetWinner = Math.floor(Math.random() * 3);
      for (let i = 0; i < 3; i += 1) {
        bias[i] = i === targetWinner ? 1 : 0.78 + Math.random() * 0.12;
      }
      setWinner(null);
      setProgress([8, 8, 8]);
      phase = "run";
    }

    beginRace();

    const tick = (now: number) => {
      if (!alive) return;
      if (phase === "hold") {
        if (now >= holdUntil) beginRace();
        raf = requestAnimationFrame(tick);
        return;
      }
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 2.15);
      setProgress(
        bias.map((b, i) => {
          const wobble = Math.sin(now / 500 + i * 1.8) * 1.8 * (1 - ease);
          return Math.min(100, 8 + ease * 90 * b + wobble);
        }),
      );
      if (t >= 1) {
        setProgress((prev) =>
          prev.map((p, i) => (i === targetWinner ? 100 : Math.min(p, 91))),
        );
        setWinner(targetWinner);
        phase = "hold";
        holdUntil = now + 1700;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="epic-race-preview" aria-hidden>
      <div className="epic-race-finish">FINISH</div>
      {runners.map((r, i) => (
        <div key={r.id} className={`epic-race-lane${winner === i ? " is-win" : ""}`}>
          <div className="epic-race-track">
            <i style={{ width: `${progress[i]}%` }} />
            <span
              className="epic-race-avatar"
              style={{ left: `min(calc(${progress[i]}% - 14px), calc(100% - 28px))` }}
            >
              <GiftImg src={r.src} />
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function MinesPreview({ onCrack }: { onCrack: (cracked: boolean) => void }) {
  const [opened, setOpened] = useState<Record<number, "cash" | "bomb">>({});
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

  useEffect(() => {
    let alive = true;
    async function demo() {
      while (alive) {
        reset();
        await wait(700);
        if (!alive) return;
        const order = [...Array(9).keys()].sort(() => Math.random() - 0.5);
        for (const idx of order) {
          if (!alive || crackedRef.current) break;
          await wait(420 + Math.random() * 280);
          if (!alive) return;
          countRef.current += 1;
          const boom = idx === bombRef.current && countRef.current >= 2;
          if (boom) {
            crackedRef.current = true;
            setOpened((prev) => ({ ...prev, [idx]: "bomb" }));
            onCrack(true);
            break;
          }
          setOpened((prev) => ({ ...prev, [idx]: "cash" }));
        }
        await wait(1700);
      }
    }
    void demo();
    return () => {
      alive = false;
    };
  }, [onCrack, reset]);

  function openTile(e: MouseEvent, idx: number) {
    e.stopPropagation();
    e.preventDefault();
    if (crackedRef.current || opened[idx]) return;
    countRef.current += 1;
    if (idx === bombRef.current || countRef.current >= 4) {
      crackedRef.current = true;
      setOpened((prev) => ({ ...prev, [idx]: "bomb" }));
      onCrack(true);
      return;
    }
    setOpened((prev) => ({ ...prev, [idx]: "cash" }));
  }

  return (
    <div className="epic-mines-preview">
      {Array.from({ length: 9 }, (_, i) => {
        const kind = opened[i];
        return (
          <button
            key={i}
            type="button"
            className={`epic-mine-cell${kind ? ` is-${kind}` : ""}`}
            onClick={(e) => openTile(e, i)}
          >
            {kind === "cash" ? <span>💎</span> : null}
            {kind === "bomb" ? <span>💣</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function SpinsPreview() {
  const [rot, setRot] = useState(0);
  const [dartOn, setDartOn] = useState(false);
  const [hit, setHit] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    async function loop() {
      let base = 0;
      while (alive) {
        setHit(null);
        setDartOn(false);
        const prize = Math.floor(Math.random() * SPIN_PRIZES.length);
        const step = 360 / SPIN_PRIZES.length;
        base += 360 * (3 + Math.floor(Math.random() * 2)) + (360 - prize * step);
        setRot(base);
        await wait(2700);
        if (!alive) return;
        setDartOn(true);
        await wait(650);
        if (!alive) return;
        setHit(prize);
        await wait(1500);
      }
    }
    void loop();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="epic-spins-preview" aria-hidden>
      <div
        className="epic-spins-wheel"
        style={{ transform: `rotate(${rot}deg)`, transitionDuration: "2.6s" }}
      >
        {SPIN_PRIZES.map((src, i) => (
          <span
            key={src}
            className={`epic-spins-prize${hit === i ? " is-hit" : ""}`}
            style={{ ["--a" as string]: `${(i / SPIN_PRIZES.length) * 360}deg` }}
          >
            <GiftImg src={src} />
          </span>
        ))}
      </div>
      <div className={`epic-spins-dart${dartOn ? " is-on" : ""}${hit != null ? " is-hit" : ""}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d="M14.5 3.5 20.5 9.5 11 19H5v-6L14.5 3.5Zm-7 12.1 1.4 1.4 7.8-7.8-1.4-1.4-7.8 7.8Z" />
        </svg>
      </div>
    </div>
  );
}

function PlinkoPreview() {
  const [ball, setBall] = useState({ x: 50, y: -12, slot: -1, dropping: false });

  useEffect(() => {
    let alive = true;
    async function loop() {
      while (alive) {
        const slot = Math.floor(Math.random() * PLINKO_MULTS.length);
        const x = 10 + (slot / (PLINKO_MULTS.length - 1)) * 80;
        setBall({ x: 50, y: -12, slot: -1, dropping: false });
        await wait(350);
        if (!alive) return;
        setBall({ x, y: 72, slot, dropping: true });
        await wait(2100);
        if (!alive) return;
        setBall((b) => ({ ...b, dropping: false }));
        await wait(1000);
      }
    }
    void loop();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="epic-plinko-preview" aria-hidden>
      <div className="epic-plinko-board">
        {Array.from({ length: 5 }, (_, row) => (
          <div key={row} className="epic-plinko-row">
            {Array.from({ length: row + 3 }, (_, col) => (
              <i key={col} />
            ))}
          </div>
        ))}
        <span
          className={`epic-plinko-orb${ball.dropping ? " is-drop" : ""}`}
          style={{
            left: `${ball.x}%`,
            top: ball.dropping ? `${ball.y}%` : "-14%",
            transitionDuration: ball.dropping ? "2s" : "0s",
          }}
        />
      </div>
      <div className="epic-plinko-mults">
        {PLINKO_MULTS.map((m, i) => (
          <b key={`${m}-${i}`} className={ball.slot === i && !ball.dropping ? "is-hit" : ""}>
            {m}
          </b>
        ))}
      </div>
    </div>
  );
}

function CrownHit() {
  return (
    <span className="epic-hit epic-hit-vip">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M3 18h18l-1.2-9.2a1 1 0 0 0-1.5-.7L14 11 12.4 4.8a.9.9 0 0 0-1.7 0L9 11 5.7 8.1a1 1 0 0 0-1.5.7L3 18Zm2.2 2h13.6v1.5H5.2V20Z" />
      </svg>
      ХИТ
    </span>
  );
}

export function EpicHome({
  onOpenGame,
  onOpenUpgrade,
  onOpenCases,
  demo,
  inTelegram,
}: {
  onOpenGame: (id: GameId) => void;
  onOpenUpgrade: () => void;
  onOpenCases: () => void;
  demo: boolean;
  inTelegram: boolean;
}) {
  const [minesCracked, setMinesCracked] = useState(false);
  const onCrack = useCallback((v: boolean) => setMinesCracked(v), []);

  return (
    <div className="epic-home fade-up">
      <LiveWinsRail inTelegram={inTelegram} demo={demo} />

      <motion.div
        className="epic-grid"
        variants={gridVariants}
        initial="hidden"
        animate="show"
      >
        <motion.button
          type="button"
          className="epic-card epic-card-upgrade epic-card-upgrade-live"
          onClick={onOpenUpgrade}
          variants={plateVariants}
          whileHover={plateHover}
          whileTap={plateTap}
          transition={plateSpring}
        >
          <CrownHit />
          <span className="epic-upgrade-live-pill"><span className="epic-upgrade-live-dot" /> LIVE</span>
          <div className="epic-card-copy">
            <div className="epic-card-title">Улучшение</div>
            <div className="epic-card-sub">Выбери подарок мечты</div>
          </div>
          <UpgradePreview />
        </motion.button>

        <motion.button
          type="button"
          className="epic-card epic-card-race"
          onClick={() => onOpenGame("roulette")}
          variants={plateVariants}
          whileHover={plateHover}
          whileTap={plateTap}
          transition={plateSpring}
        >
          <div className="epic-mini epic-mini-fill">
            <RacePreview />
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title-row">
              <span className="epic-card-title">Race</span>
              <span className="epic-new">NEW</span>
            </div>
            <div className="epic-card-sub">Pepe · Redo · Cat</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          className={`epic-card epic-card-mines${minesCracked ? " is-cracked" : ""}`}
          onClick={() => onOpenGame("dice")}
          variants={plateVariants}
          whileHover={plateHover}
          whileTap={plateTap}
          transition={plateSpring}
        >
          {minesCracked ? <span className="epic-crack" aria-hidden /> : null}
          <div className="epic-mini epic-mini-fill epic-mini-mines-wrap">
            <MinesPreview onCrack={onCrack} />
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Mines</div>
            <div className="epic-card-sub">Обходи мины</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          className="epic-card epic-card-spins"
          onClick={() => onOpenGame("slots")}
          variants={plateVariants}
          whileHover={plateHover}
          whileTap={plateTap}
          transition={plateSpring}
        >
          <div className="epic-mini epic-mini-fill">
            <SpinsPreview />
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Spins</div>
            <div className="epic-card-sub">Собирай подарки</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          className="epic-card epic-card-plinko"
          onClick={() => onOpenGame("roulette")}
          variants={plateVariants}
          whileHover={plateHover}
          whileTap={plateTap}
          transition={plateSpring}
        >
          <div className="epic-mini epic-mini-fill">
            <PlinkoPreview />
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Plinko</div>
            <div className="epic-card-sub">Выигрывай до ×10</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          className="epic-card epic-card-gift epic-card-bday"
          onClick={onOpenCases}
          variants={plateVariants}
          whileHover={plateHover}
          whileTap={plateTap}
          transition={plateSpring}
        >
          <div className="epic-mini-art" aria-hidden>
            <GiftImg src={CASE_GIFT} />
            <span>B-DAY</span>
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Cases</div>
            <div className="epic-card-sub">Открой подарок</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          className="epic-card epic-card-gift epic-card-ring"
          onClick={() => onOpenGame("dice")}
          variants={plateVariants}
          whileHover={plateHover}
          whileTap={plateTap}
          transition={plateSpring}
        >
          <div className="epic-mini-art" aria-hidden>
            <GiftImg src={RING_GIFT} />
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Gifts</div>
            <div className="epic-card-sub">Редкие призы</div>
          </div>
        </motion.button>
      </motion.div>
    </div>
  );
}
