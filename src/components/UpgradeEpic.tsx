"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ensureStarterGifts,
  removeClaimedGift,
  saveClaimedGift,
  type ClaimedGift,
} from "@/lib/claimedGifts";
import {
  GIFT_COLLECTIONS,
  giftImageUrl,
  sharpenGiftUrl,
  type GiftCollection,
} from "@/lib/telegramGifts";

type Preset =
  | { kind: "x"; label: "X2" | "X4" | "X8"; chance: number; mult: number }
  | { kind: "pct"; label: "35%" | "55%" | "75%"; chance: number; mult: number };

const PRESETS: Preset[] = [
  { kind: "x", label: "X2", chance: 50, mult: 2 },
  { kind: "x", label: "X4", chance: 25, mult: 4 },
  { kind: "x", label: "X8", chance: 12, mult: 8 },
  { kind: "pct", label: "35%", chance: 35, mult: 2.8 },
  { kind: "pct", label: "55%", chance: 55, mult: 1.8 },
  { kind: "pct", label: "75%", chance: 75, mult: 1.3 },
];

const SPIN_MS = 3200;
const CX = 130;
const CY = 130;

export type UpgradeTarget = {
  slug: string;
  name: string;
  model: string;
  nftId: number;
  imageUrl: string;
};

function pickTarget(collection: GiftCollection): UpgradeTarget {
  const model = collection.models[Math.floor(Math.random() * collection.models.length)]!;
  const nftId = 1 + Math.floor(Math.random() * Math.max(1, collection.maxId));
  return {
    slug: collection.slug,
    name: collection.name,
    model,
    nftId,
    imageUrl: giftImageUrl(collection.slug, nftId, "large"),
  };
}

/** Green win sector centered at bottom (180°), span = chance% of the circle. */
function greenSector(chance: number) {
  const span = (Math.max(0, Math.min(100, chance)) / 100) * 360;
  const start = 180 - span / 2;
  const end = 180 + span / 2;
  return { span, start, end };
}

function normDeg(deg: number) {
  return ((deg % 360) + 360) % 360;
}

function inGreenZone(landDeg: number, chance: number) {
  const { start, end } = greenSector(chance);
  const d = normDeg(landDeg);
  return d >= start && d <= end;
}

function GiftThumb({ url, className }: { url: string; className?: string }) {
  const large = sharpenGiftUrl(url, "large");
  const medium = sharpenGiftUrl(url, "medium");
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={large}
      srcSet={`${medium} 1x, ${large} 2x`}
      alt=""
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
}

export function UpgradeEpic({
  initialGift,
  onOpenInventory,
}: {
  initialGift: ClaimedGift | null;
  onOpenInventory: () => void;
}) {
  const [source, setSource] = useState<ClaimedGift | null>(initialGift);
  const [target, setTarget] = useState<UpgradeTarget | null>(null);
  const [preset, setPreset] = useState<Preset | null>(null);
  const [sheet, setSheet] = useState<"source" | "target" | null>(null);
  const [inventory, setInventory] = useState<ClaimedGift[]>([]);
  const [targets, setTargets] = useState<UpgradeTarget[]>([]);
  const [busy, setBusy] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [needleDeg, setNeedleDeg] = useState(0);
  const [result, setResult] = useState("");
  const [resultKind, setResultKind] = useState<"win" | "lose" | "">("");
  const spinTimer = useRef<number | null>(null);

  useEffect(() => {
    setSource(initialGift);
    setResult("");
    setResultKind("");
  }, [initialGift?.id]);

  useEffect(() => {
    return () => {
      if (spinTimer.current) window.clearTimeout(spinTimer.current);
    };
  }, []);

  useEffect(() => {
    if (sheet === "source") setInventory(ensureStarterGifts());
    if (sheet === "target") {
      const midRare = GIFT_COLLECTIONS.filter((c) => c.tier === "mid" || c.tier === "rare");
      const commons = GIFT_COLLECTIONS.filter((c) => c.tier === "common").slice(0, 8);
      setTargets([...midRare, ...commons].slice(0, 18).map(pickTarget));
    }
  }, [sheet]);

  const chance = preset?.chance ?? 0;
  const ready = Boolean(source && target && preset);

  const arc = useMemo(() => {
    const r = 88;
    const circ = 2 * Math.PI * r;
    const len = (Math.max(0, Math.min(100, chance)) / 100) * circ;
    const offset = (circ - len) / 2;
    return { circ, len, offset };
  }, [chance]);

  function selectPreset(next: Preset) {
    if (!source || busy) return;
    setPreset(next);
    setResult("");
    setResultKind("");
    // Park needle just before the green zone
    const { start } = greenSector(next.chance);
    setNeedleDeg(start);
  }

  function applyWin(src: ClaimedGift, tgt: UpgradeTarget, mult: number) {
    removeClaimedGift(src.id);
    const prize: ClaimedGift = {
      id: `up_${tgt.slug}_${tgt.nftId}_${Date.now()}`,
      slug: tgt.slug,
      name: tgt.name,
      model: tgt.model,
      nftId: tgt.nftId,
      imageUrl: tgt.imageUrl,
      multiplier: Number((src.multiplier * mult).toFixed(2)),
      claimedAt: Date.now(),
    };
    saveClaimedGift(prize);
    setSource(prize);
    setTarget(null);
    setPreset(null);
    return prize;
  }

  function applyLose(src: ClaimedGift) {
    removeClaimedGift(src.id);
    setSource(null);
    setTarget(null);
    setPreset(null);
  }

  function rollUpgrade() {
    if (!ready || !source || !target || !preset || busy) return;

    setBusy(true);
    setSpinning(true);
    setResult("");
    setResultKind("");

    // Random stop anywhere on the dial — win only if tip lands in green.
    const land = Math.random() * 360;
    const win = inGreenZone(land, preset.chance);
    const turns = 5 + Math.floor(Math.random() * 4); // 5–8 full spins
    const from = needleDeg;
    // Always spin forward from current angle so CSS transition animates smoothly
    const base = Math.ceil(from / 360) * 360;
    const finalDeg = base + turns * 360 + land;
    setNeedleDeg(finalDeg);

    if (spinTimer.current != null) window.clearTimeout(spinTimer.current);
    spinTimer.current = window.setTimeout(() => {
      setSpinning(false);
      if (win) {
        const prize = applyWin(source, target, preset.mult);
        setResult(`Выигрыш! ${prize.name} · ×${prize.multiplier.toFixed(2)}`);
        setResultKind("win");
      } else {
        applyLose(source);
        setResult("Проигрыш — подарок сгорел");
        setResultKind("lose");
      }
      setBusy(false);
      spinTimer.current = null;
    }, SPIN_MS);
  }

  const ctaLabel = !source
    ? "Выберите подарки для улучшения"
    : !target
      ? "Выберите цель"
      : !preset
        ? "Выберите шанс"
        : busy
          ? "Крутим…"
          : "Улучшить";

  return (
    <section className="upgrade-epic fade-up">
      <div className="upgrade-gauge" aria-hidden>
        <svg viewBox="0 0 260 260" className="upgrade-gauge-svg">
          <defs>
            <linearGradient id="upgrade-green" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#4ade80" />
            </linearGradient>
            <linearGradient id="upgrade-needle" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#f5f3ff" />
            </linearGradient>
            <filter id="upgrade-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <circle cx={CX} cy={CY} r="88" className="upgrade-gauge-track" />

          {chance > 0 ? (
            <circle
              cx={CX}
              cy={CY}
              r="88"
              className="upgrade-gauge-arc"
              style={{
                strokeDasharray: `${arc.len} ${arc.circ}`,
                strokeDashoffset: -arc.offset,
              }}
            />
          ) : null}

          {Array.from({ length: 40 }, (_, i) => {
            const a = (i / 40) * Math.PI * 2 - Math.PI / 2;
            const inner = 83;
            const outer = 88;
            return (
              <line
                key={i}
                x1={CX + Math.cos(a) * inner}
                y1={CY + Math.sin(a) * inner}
                x2={CX + Math.cos(a) * outer}
                y2={CY + Math.sin(a) * outer}
                className="upgrade-gauge-tick"
              />
            );
          })}

          <text x={CX} y="22" textAnchor="middle" className="upgrade-gauge-num">
            100
          </text>
          <text x="22" y="134" textAnchor="middle" className="upgrade-gauge-num">
            50
          </text>
          <text x="238" y="134" textAnchor="middle" className="upgrade-gauge-num">
            50
          </text>
          <text x={CX} y="248" textAnchor="middle" className="upgrade-gauge-num">
            0
          </text>

          {/* Spinner arrow — points up at 0°, rotates clockwise */}
          <g
            className={`upgrade-gauge-needle${spinning ? " is-spinning" : ""}`}
            style={{
              transform: `rotate(${needleDeg}deg)`,
              transitionDuration: spinning ? `${SPIN_MS}ms` : "0.35s",
            }}
          >
            <line
              x1={CX}
              y1={CY + 18}
              x2={CX}
              y2={CY - 72}
              stroke="url(#upgrade-needle)"
              strokeWidth="4"
              strokeLinecap="round"
              filter="url(#upgrade-glow)"
            />
            <polygon
              points={`${CX},${CY - 86} ${CX - 9},${CY - 68} ${CX + 9},${CY - 68}`}
              fill="#ede9fe"
              stroke="#7c3aed"
              strokeWidth="1.2"
              filter="url(#upgrade-glow)"
            />
            <circle cx={CX} cy={CY} r="8" className="upgrade-gauge-hub" />
          </g>
        </svg>

        <div className="upgrade-gauge-core">
          {source ? (
            <div className="upgrade-gauge-selected">
              <GiftThumb url={source.imageUrl} className="upgrade-gauge-gift" />
              {target ? (
                <GiftThumb url={target.imageUrl} className="upgrade-gauge-gift is-target" />
              ) : null}
              {chance > 0 ? <span className="upgrade-gauge-chance">{chance}%</span> : null}
            </div>
          ) : (
            <>
              <span className="upgrade-gauge-icon" aria-hidden>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M2 7h20v5H2V7Zm10 0V4m0 3H7.5A2.5 2.5 0 0 1 7.5 2C10 2 12 4.5 12 7Zm0 0h4.5A2.5 2.5 0 0 0 16.5 2C14 2 12 4.5 12 7Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <p className="upgrade-gauge-hint">Выберите подарки для улучшения</p>
            </>
          )}
        </div>
      </div>

      <div className="upgrade-slots">
        <button
          type="button"
          className={`upgrade-slot${source ? " is-filled" : " is-active"}`}
          onClick={() => !busy && setSheet("source")}
          disabled={busy}
        >
          {source ? (
            <>
              <GiftThumb url={source.imageUrl} className="upgrade-slot-img" />
              <span className="upgrade-slot-title">{source.name}</span>
              <span className="upgrade-slot-sub">#{source.nftId}</span>
            </>
          ) : (
            <>
              <span className="upgrade-slot-plus">+</span>
              <span className="upgrade-slot-title">Выберите подарки</span>
              <span className="upgrade-slot-sub">Из вашего инвентаря</span>
            </>
          )}
        </button>

        <button
          type="button"
          className="upgrade-slot-arrow"
          aria-label="Дальше"
          disabled={!source || busy}
          onClick={() => source && setSheet("target")}
        >
          →
        </button>

        <button
          type="button"
          className={`upgrade-slot${target ? " is-filled" : source ? " is-active" : ""}`}
          onClick={() => source && !busy && setSheet("target")}
          disabled={!source || busy}
        >
          {target ? (
            <>
              <GiftThumb url={target.imageUrl} className="upgrade-slot-img" />
              <span className="upgrade-slot-title">{target.name}</span>
              <span className="upgrade-slot-sub">{target.model}</span>
            </>
          ) : (
            <>
              <span className="upgrade-slot-plus">+</span>
              <span className="upgrade-slot-title">Выберите цель</span>
              <span className="upgrade-slot-sub">Или пресет ниже</span>
            </>
          )}
        </button>
      </div>

      <div className="upgrade-presets" role="group" aria-label="Шанс улучшения">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className={`upgrade-preset${preset?.label === p.label ? " is-on" : ""}`}
            disabled={!source || busy}
            onClick={() => selectPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={`upgrade-epic-cta${ready ? " is-ready" : ""}`}
        disabled={!ready || busy}
        onClick={rollUpgrade}
      >
        {ctaLabel}
      </button>

      {result ? (
        <p
          className={`upgrade-epic-result${resultKind === "lose" ? " is-lose" : ""}${
            resultKind === "win" ? " is-win" : ""
          }`}
          role="status"
        >
          {result}
        </p>
      ) : chance > 0 && !busy ? (
        <p className="upgrade-epic-hint">
          Стрелка крутится и останавливается случайно · зелёная зона {chance}% — выигрыш, мимо —
          подарок сгорает
        </p>
      ) : null}

      {sheet ? (
        <div className="inv-sheet-backdrop" onClick={() => setSheet(null)}>
          <div
            className="inv-sheet upgrade-pick-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {sheet === "source" ? (
              <>
                <h3 className="inv-sheet-title">Из инвентаря</h3>
                <p className="inv-sheet-text">Выберите подарок для улучшения</p>
                {inventory.length === 0 ? (
                  <>
                    <p className="mt-3 text-center text-sm text-[var(--muted)]">Инвентарь пуст</p>
                    <button
                      type="button"
                      className="btn btn-purple mt-3 w-full py-2.5"
                      onClick={() => {
                        setSheet(null);
                        onOpenInventory();
                      }}
                    >
                      Открыть инвентарь
                    </button>
                  </>
                ) : (
                  <div className="upgrade-pick-grid">
                    {inventory.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className="upgrade-pick-card"
                        onClick={() => {
                          setSource(g);
                          setPreset(null);
                          setResult("");
                          setResultKind("");
                          setNeedleDeg(0);
                          setSheet(null);
                        }}
                      >
                        <GiftThumb url={g.imageUrl} className="upgrade-pick-img" />
                        <span className="upgrade-pick-name">{g.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h3 className="inv-sheet-title">Цель улучшения</h3>
                <p className="inv-sheet-text">Выберите приз при попадании в зелёную зону</p>
                <div className="upgrade-pick-grid">
                  {targets.map((t) => (
                    <button
                      key={`${t.slug}-${t.nftId}`}
                      type="button"
                      className="upgrade-pick-card"
                      onClick={() => {
                        setTarget(t);
                        setSheet(null);
                      }}
                    >
                      <GiftThumb url={t.imageUrl} className="upgrade-pick-img" />
                      <span className="upgrade-pick-name">{t.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            <button type="button" className="btn btn-soft mt-3 w-full py-2.5" onClick={() => setSheet(null)}>
              Закрыть
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
