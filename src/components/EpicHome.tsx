"use client";

import { useCallback, useState, type ReactNode } from "react";
import { motion, type Variants } from "framer-motion";
import {
  Backdrop,
  CasesScene,
  GiftsScene,
  MinesScene,
  PlinkoScene,
  RaceScene,
  SpinsScene,
  Still,
  UpgradeScene,
} from "@/components/HubPreviews";
import { LiveWinsRail } from "@/components/LiveWinsRail";
import { ClosedMark } from "@/components/ClosedMark";
import { CLOSED } from "@/lib/closedGames";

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

function Plate({
  className,
  symbol,
  badge,
  title,
  sub,
  onClick,
  closed = false,
  children,
}: {
  className: string;
  symbol: Parameters<typeof Backdrop>[0]["symbol"];
  badge?: ReactNode;
  title: string;
  sub: string;
  onClick: () => void;
  closed?: boolean;
  children: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      className={`gp ${className}${closed ? " is-closed" : ""}`}
      onClick={onClick}
      disabled={closed}
      variants={plateVariants}
      whileHover={closed ? undefined : plateHover}
      whileTap={closed ? undefined : plateTap}
      transition={plateSpring}
    >
      <Backdrop symbol={symbol} />
      {badge}
      <div className="gp-scene">
        <Still.Provider value={closed}>{children}</Still.Provider>
      </div>
      <div className="gp-text">
        <span className="gp-title">{title}</span>
        <span className="gp-sub">{sub}</span>
      </div>
      {closed ? <ClosedMark compact /> : null}
    </motion.button>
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
        <Plate
          className="gp-upgrade"
          symbol="up"
          title="Улучшение"
          sub="Выбери подарок мечты"
          onClick={onOpenUpgrade}
          badge={
            <>
              <span className="banner-badge gp-hit">♛ ХИТ</span>
              <span className="gp-live">
                <i /> LIVE
              </span>
            </>
          }
        >
          <UpgradeScene />
        </Plate>

        <Plate
          className="gp-racing"
          symbol="flag"
          title="Race"
          sub="Pepe · Redo · Cat"
          onClick={() => onOpenGame("roulette")}
          closed={CLOSED.roulette}
          badge={<span className="banner-badge is-new gp-corner">NEW</span>}
        >
          <RaceScene />
        </Plate>

        <Plate
          className={`gp-mining${minesCracked ? " is-cracked" : ""}`}
          symbol="gem"
          title="Mines"
          sub="Обходи мины"
          onClick={() => onOpenGame("dice")}
          closed={CLOSED.dice}
        >
          <MinesScene onCrack={onCrack} />
        </Plate>

        <Plate
          className="gp-spinning"
          symbol="star"
          title="Spins"
          sub="Собирай подарки"
          onClick={() => onOpenGame("slots")}
          closed={CLOSED.slots}
        >
          <SpinsScene />
        </Plate>

        <Plate
          className="gp-plink"
          symbol="dot"
          title="Plinko"
          sub="Выигрывай до ×10"
          onClick={() => onOpenGame("roulette")}
          closed={CLOSED.roulette}
        >
          <PlinkoScene />
        </Plate>

        <Plate
          className="gp-cases"
          symbol="gift"
          title="Cases"
          sub="Открой подарок"
          onClick={onOpenCases}
          badge={<span className="banner-badge gp-corner gp-bday">B-DAY</span>}
        >
          <CasesScene />
        </Plate>

        <Plate
          className="gp-rare"
          symbol="heart"
          title="Gifts"
          sub="Редкие призы"
          onClick={() => onOpenGame("dice")}
          closed={CLOSED.dice}
        >
          <GiftsScene />
        </Plate>
      </motion.div>
    </div>
  );
}
