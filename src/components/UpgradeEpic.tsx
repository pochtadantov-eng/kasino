"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ensureStarterGifts,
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

  useEffect(() => {
    setSource(initialGift);
    setResult("");
  }, [initialGift?.id]);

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
    // Center the win sector at the bottom (180deg in SVG after -90 rotate → bottom)
    const offset = (circ - len) / 2;
    return { circ, len, offset, r };
  }, [chance]);

  function selectPreset(next: Preset) {
    if (!source) return;
    setPreset(next);
    setResult("");
    // Point needle at the start of the green sector (visual cue)
    const span = (next.chance / 100) * 360;
    setNeedleDeg(180 - span / 2);
  }

  function rollUpgrade() {
    if (!ready || !source || !target || !preset || busy) return;
    setBusy(true);
    setSpinning(true);
    setResult("");
    const win = Math.random() * 100 < preset.chance;
    const span = (preset.chance / 100) * 360;
    const landInGreen = 180 - span / 2 + Math.random() * span;
    const landMiss =
      Math.random() < 0.5
        ? (180 + span / 2 + Math.random() * (360 - span)) % 360
        : (180 - span / 2 - Math.random() * (360 - span) + 360) % 360;
    const land = win ? landInGreen : landMiss;
    const turns = 4 + Math.floor(Math.random() * 3);
    setNeedleDeg(turns * 360 + land);

    window.setTimeout(() => {
      setSpinning(false);
      setResult(
        win
          ? `Успех! Цель: ${target.name} · ×${preset.mult.toFixed(2)}`
          : "Не повезло — подарок остаётся у вас",
      );
      setBusy(false);
    }, 2200);
  }

  const ctaLabel = !source
    ? "Выберите подарки для улучшения"
    : !target
      ? "Выберите цель"
      : !preset
        ? "Выберите шанс"
        : busy
          ? "Улучшаем…"
          : "Улучшить";

  return (
    <section className="upgrade-epic fade-up">
      <div className="upgrade-gauge" aria-hidden>
        {/* Extra viewBox margin so 0 / 50 / 100 sit outside the ring */}
        <svg viewBox="0 0 260 260" className="upgrade-gauge-svg">
          <defs>
            <linearGradient id="upgrade-green" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#4ade80" />
            </linearGradient>
            <filter id="upgrade-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Track — centered in padded viewBox */}
          <circle cx="130" cy="130" r="88" className="upgrade-gauge-track" />

          {/* Chance arc (bottom-centered) */}
          {chance > 0 ? (
            <circle
              cx="130"
              cy="130"
              r="88"
              className="upgrade-gauge-arc"
              style={{
                strokeDasharray: `${arc.len} ${arc.circ}`,
                strokeDashoffset: -arc.offset,
              }}
            />
          ) : null}

          {/* Tick marks — same short length all around (incl. 0 / 50 / 100) */}
          {Array.from({ length: 40 }, (_, i) => {
            const a = (i / 40) * Math.PI * 2 - Math.PI / 2;
            const inner = 83;
            const outer = 88;
            const x1 = 130 + Math.cos(a) * inner;
            const y1 = 130 + Math.sin(a) * inner;
            const x2 = 130 + Math.cos(a) * outer;
            const y2 = 130 + Math.sin(a) * outer;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                className="upgrade-gauge-tick"
              />
            );
          })}

          {/* Scale labels outside the ring */}
          <text x="130" y="22" textAnchor="middle" className="upgrade-gauge-num">
            100
          </text>
          <text x="22" y="134" textAnchor="middle" className="upgrade-gauge-num">
            50
          </text>
          <text x="238" y="134" textAnchor="middle" className="upgrade-gauge-num">
            50
          </text>
          <text x="130" y="248" textAnchor="middle" className="upgrade-gauge-num">
            0
          </text>

          {/* Needle */}
          <g
            className={`upgrade-gauge-needle${spinning ? " is-spinning" : ""}`}
            style={{ transform: `rotate(${needleDeg}deg)` }}
          >
            <line x1="130" y1="130" x2="130" y2="48" filter="url(#upgrade-glow)" />
            <circle cx="130" cy="130" r="6" className="upgrade-gauge-hub" />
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
          onClick={() => setSheet("source")}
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
          disabled={!source}
          onClick={() => source && setSheet("target")}
        >
          →
        </button>

        <button
          type="button"
          className={`upgrade-slot${target ? " is-filled" : source ? " is-active" : ""}`}
          onClick={() => source && setSheet("target")}
          disabled={!source}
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
            disabled={!source}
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
        <p className="upgrade-epic-result" role="status">
          {result}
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
                <p className="inv-sheet-text">Или выберите пресет шанса ниже</p>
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
