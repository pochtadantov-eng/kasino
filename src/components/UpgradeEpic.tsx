"use client";

import { GiftLottie, GiftStill } from "@/components/GiftLottie";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  loadClaimedGifts,
  syncClaimedGiftsFromServer,
  removeClaimedGift,
  saveClaimedGift,
  type ClaimedGift,
} from "@/lib/claimedGifts";
import {
  GIFT_COLLECTIONS,
  giftImageUrl,
  pickExistingGiftNft,
  randomGiftNftId,
  type GiftCollection,
  type GiftTier,
} from "@/lib/telegramGifts";
import {
  UPGRADE_PRESETS,
  formatTon,
  giftTonPrice,
  presetNominalChance,
  presetTargetBand,
  resolveUpgradeChance,
  targetFitsPreset,
  upgradeTargetAllowed,
  greenSector,
  type UpgradePresetDef,
} from "@/lib/upgradeOdds";

type Preset = UpgradePresetDef;

const SPIN_MS = 3200;
const CX = 130;
const CY = 130;

const TIER_FALLBACK_MULT: Record<GiftTier, number> = {
  common: 1.6,
  mid: 4.2,
  rare: 12,
};

export type UpgradeTarget = {
  slug: string;
  name: string;
  model: string;
  nftId: number;
  imageUrl: string;
  /** Estimated inventory multiplier (price ≈ mult×10 without floor). */
  multiplier: number;
  tier: GiftTier;
};

function pickTargetSync(collection: GiftCollection): UpgradeTarget {
  const model = collection.models[Math.floor(Math.random() * collection.models.length)]!;
  const nftId = randomGiftNftId(collection.maxId);
  return {
    slug: collection.slug,
    name: collection.name,
    model,
    nftId,
    imageUrl: giftImageUrl(collection.slug, nftId, "large"),
    multiplier: TIER_FALLBACK_MULT[collection.tier],
    tier: collection.tier,
  };
}

async function pickTarget(collection: GiftCollection): Promise<UpgradeTarget> {
  const model = collection.models[Math.floor(Math.random() * collection.models.length)]!;
  const art = await pickExistingGiftNft(collection.slug, collection.maxId);
  return {
    slug: collection.slug,
    name: collection.name,
    model,
    nftId: art.nftId,
    imageUrl: art.imageUrl,
    multiplier: TIER_FALLBACK_MULT[collection.tier],
    tier: collection.tier,
  };
}

function GiftThumb({ url, className }: { url: string; className?: string }) {
  const match = url.match(/gift\/([^/]+)-(\d+)\./i);
  const slug = match?.[1] ?? "homemadecake";
  const nftId = match ? Number(match[2]) : 1;
  return <GiftStill slug={slug} nftId={nftId} imageUrl={url} className={className} />;
}

function buildTargetPoolSync(): UpgradeTarget[] {
  const midRare = GIFT_COLLECTIONS.filter((c) => c.tier === "mid" || c.tier === "rare");
  const commons = GIFT_COLLECTIONS.filter((c) => c.tier === "common");
  return [...midRare, ...commons].map(pickTargetSync);
}

async function buildTargetPool(): Promise<UpgradeTarget[]> {
  const midRare = GIFT_COLLECTIONS.filter((c) => c.tier === "mid" || c.tier === "rare");
  const commons = GIFT_COLLECTIONS.filter((c) => c.tier === "common").slice(0, 24);
  return Promise.all([...midRare, ...commons].map((c) => pickTarget(c)));
}

export function UpgradeEpic({
  initialGift,
  onOpenInventory,
  onSellGift,
}: {
  initialGift: ClaimedGift | null;
  onOpenInventory: () => void;
  /** Credit TON on the server and update the session wallet. */
  onSellGift?: (gift: ClaimedGift, priceTon: number) => void | Promise<void>;
}) {
  const [source, setSource] = useState<ClaimedGift | null>(initialGift);
  const [target, setTarget] = useState<UpgradeTarget | null>(null);
  const [preset, setPreset] = useState<Preset | null>(null);
  const [sheet, setSheet] = useState<"source" | "target" | null>(null);
  const [inventory, setInventory] = useState<ClaimedGift[]>([]);
  const [targetPool, setTargetPool] = useState<UpgradeTarget[]>([]);
  const [floors, setFloors] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [needleDeg, setNeedleDeg] = useState(0);
  const [result, setResult] = useState("");
  const [resultKind, setResultKind] = useState<"win" | "lose" | "">("");
  const [outcome, setOutcome] = useState<null | {
    kind: "win" | "lose";
    gift: ClaimedGift;
    ton: number;
    chance: number;
  }>(null);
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
    let cancelled = false;
    async function loadFloors() {
      try {
        const res = await fetch("/api/gifts/floors");
        if (!res.ok) return;
        const data = (await res.json()) as { floors?: Record<string, number> };
        if (!cancelled && data.floors) setFloors(data.floors);
      } catch {
        /* keep multiplier fallback */
      }
    }
    void loadFloors();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (sheet === "source") {
      setInventory(loadClaimedGifts());
      void syncClaimedGiftsFromServer().then((fresh) => {
        if (fresh) setInventory(fresh);
      });
    }
    if (sheet !== "target") return;
    let cancelled = false;
    setTargetPool(buildTargetPoolSync());
    void buildTargetPool().then((pool) => {
      if (!cancelled) setTargetPool(pool);
    });
    return () => {
      cancelled = true;
    };
  }, [sheet]);

  const sourceTon = source ? giftTonPrice(source.slug, source.multiplier, floors) : 0;
  const targetTon = target ? giftTonPrice(target.slug, target.multiplier, floors) : 0;

  const odds = useMemo(
    () => resolveUpgradeChance({ sourceTon, targetTon, preset }),
    [sourceTon, targetTon, preset],
  );

  const chance = source && target ? odds.chance : preset ? presetNominalChance(preset) : 0;
  const ready = Boolean(source && target && chance > 0);

  const filteredTargets = useMemo(() => {
    if (!sourceTon) return targetPool;
    let list = targetPool.filter((t) => {
      const ton = giftTonPrice(t.slug, t.multiplier, floors);
      return upgradeTargetAllowed(sourceTon, ton);
    });
    if (preset) {
      const fitted = list.filter((t) =>
        targetFitsPreset(sourceTon, giftTonPrice(t.slug, t.multiplier, floors), preset),
      );
      if (fitted.length >= 4) list = fitted;
      else {
        // Soft sort by distance to ideal band if too few exact fits
        const { ideal } = presetTargetBand(sourceTon, preset);
        list = [...list].sort((a, b) => {
          const da = Math.abs(giftTonPrice(a.slug, a.multiplier, floors) - ideal);
          const db = Math.abs(giftTonPrice(b.slug, b.multiplier, floors) - ideal);
          return da - db;
        });
      }
    } else {
      list = [...list].sort(
        (a, b) =>
          giftTonPrice(a.slug, a.multiplier, floors) - giftTonPrice(b.slug, b.multiplier, floors),
      );
    }
    return list.slice(0, 24);
  }, [targetPool, sourceTon, floors, preset]);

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
    // If current target doesn't fit the new band, clear it
    if (target) {
      const ton = giftTonPrice(target.slug, target.multiplier, floors);
      if (!targetFitsPreset(sourceTon, ton, next)) setTarget(null);
    }
    const { start } = greenSector(presetNominalChance(next));
    setNeedleDeg(start);
  }

  function applyWin(src: ClaimedGift, prize: ClaimedGift) {
    removeClaimedGift(src.id);
    saveClaimedGift(prize);
    setSource(prize);
    setTarget(null);
    setPreset(null);
    return prize;
  }

  function applyLose(src: ClaimedGift, lostChance: number, lostTon: number) {
    const snapshot = { ...src };
    removeClaimedGift(src.id);
    setSource(null);
    setTarget(null);
    setPreset(null);
    setOutcome({ kind: "lose", gift: snapshot, ton: lostTon, chance: lostChance });
  }

  function closeOutcomeModal() {
    setOutcome(null);
  }

  function onWinUpgrade() {
    if (!outcome || outcome.kind !== "win") return;
    setSource(outcome.gift);
    setTarget(null);
    setPreset(null);
    setResult("");
    setResultKind("");
    setNeedleDeg(0);
    closeOutcomeModal();
  }

  async function onWinSell() {
    if (!outcome || outcome.kind !== "win" || busy) return;
    const prize = outcome.gift;
    const price = outcome.ton || giftTonPrice(prize.slug, prize.multiplier, floors);
    setBusy(true);
    try {
      await onSellGift?.(prize, price);
      removeClaimedGift(prize.id);
      setInventory(loadClaimedGifts());
      setSource(null);
      setTarget(null);
      setPreset(null);
      setResult(`Продано за ${formatTon(price)} TON`);
      setResultKind("");
      closeOutcomeModal();
    } catch {
      setResult("Не удалось продать");
      setResultKind("lose");
    } finally {
      setBusy(false);
    }
  }

  function onWinInventory() {
    closeOutcomeModal();
    onOpenInventory();
  }

  function onLoseRetry() {
    closeOutcomeModal();
    setResult("");
    setResultKind("");
    setNeedleDeg(0);
    setInventory(loadClaimedGifts());
    setSheet("source");
  }

  async function rollUpgrade() {
    if (!ready || !source || !target || busy) return;

    const live = resolveUpgradeChance({ sourceTon, targetTon, preset });
    if (!(live.chance > 0)) return;

    setBusy(true);
    setSpinning(true);
    setResult("");
    setResultKind("");
    setOutcome(null);

    type UpgradeReply = {
      win?: boolean;
      land?: number;
      chance?: number;
      sourceTon?: number;
      targetTon?: number;
      prize?: ClaimedGift | null;
      error?: string;
    };
    let data: UpgradeReply | null = null;
    try {
      const res = await fetch("/api/gifts/upgrade", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sourceId: source.id,
          targetSlug: target.slug,
          targetModel: target.model,
          targetNftId: target.nftId,
        }),
      });
      const json = (await res.json()) as UpgradeReply;
      if (res.ok && typeof json.land === "number") data = json;
      else data = { error: json.error || "upgrade_failed" };
    } catch {
      data = { error: "network" };
    }

    if (typeof data.land !== "number") {
      setSpinning(false);
      setBusy(false);
      setResult(
        data.error === "gift_not_found"
          ? "Подарок не найден"
          : data.error === "bad_target"
            ? "Эта цель недоступна"
            : data.error === "rate_limited"
              ? "Слишком часто, подождите"
              : "Не удалось улучшить",
      );
      setResultKind("lose");
      void syncClaimedGiftsFromServer().then((fresh) => {
        if (fresh) setInventory(fresh);
      });
      return;
    }

    const land = data.land;
    const win = Boolean(data.win);
    const realChance = typeof data.chance === "number" ? data.chance : live.chance;
    const wonTon = typeof data.targetTon === "number" ? data.targetTon : targetTon;
    const lostTon = typeof data.sourceTon === "number" ? data.sourceTon : sourceTon;
    const prizeGift = data.prize ?? null;

    const turns = 5 + Math.floor(Math.random() * 4);
    const from = needleDeg;
    const base = Math.ceil(from / 360) * 360;
    setNeedleDeg(base + turns * 360 + land);

    if (spinTimer.current != null) window.clearTimeout(spinTimer.current);
    spinTimer.current = window.setTimeout(() => {
      setSpinning(false);
      if (win && prizeGift) {
        const prize = applyWin(source, {
          id: prizeGift.id,
          slug: prizeGift.slug,
          name: prizeGift.name,
          model: prizeGift.model,
          nftId: prizeGift.nftId,
          imageUrl: prizeGift.imageUrl,
          multiplier: prizeGift.multiplier,
          claimedAt: prizeGift.claimedAt,
        });
        setOutcome({ kind: "win", gift: prize, ton: wonTon, chance: realChance });
        setResultKind("win");
      } else {
        applyLose(source, realChance, lostTon);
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
      : busy
        ? "Крутим…"
        : `Улучшить · ${chance}%`;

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
            return (
              <line
                key={i}
                x1={CX + Math.cos(a) * 83}
                y1={CY + Math.sin(a) * 83}
                x2={CX + Math.cos(a) * 88}
                y2={CY + Math.sin(a) * 88}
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
              <span className="upgrade-slot-sub">
                #{source.nftId} · {formatTon(sourceTon)} TON
              </span>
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
              <span className="upgrade-slot-sub">
                {target.model} · {formatTon(targetTon)} TON
              </span>
            </>
          ) : (
            <>
              <span className="upgrade-slot-plus">+</span>
              <span className="upgrade-slot-title">Выберите цель</span>
              <span className="upgrade-slot-sub">Дороже ставки · или пресет</span>
            </>
          )}
        </button>
      </div>

      <div className="upgrade-presets" role="group" aria-label="Множитель и шанс">
        {UPGRADE_PRESETS.map((p) => {
          const chipChance = source && target && preset?.id === p.id ? chance : presetNominalChance(p);
          return (
            <button
              key={p.id}
              type="button"
              className={`upgrade-preset${preset?.id === p.id ? " is-on" : ""}`}
              disabled={!source || busy}
              onClick={() => selectPreset(p)}
              title={
                p.kind === "x"
                  ? `×${p.nominal} ≈ ${presetNominalChance(p)}%`
                  : `${p.nominal}% ≈ ×${(100 / p.nominal) * 0.92}`
              }
            >
              <span className="upgrade-preset-main">{p.id}</span>
              <span className="upgrade-preset-sub">{chipChance}%</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className={`upgrade-epic-cta${ready ? " is-ready" : ""}`}
        disabled={!ready || busy}
        onClick={() => void rollUpgrade()}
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
      ) : null}

      {outcome ? (
        <div className="upgrade-win-backdrop" role="presentation">
          <div
            className={`upgrade-win-modal${outcome.kind === "lose" ? " is-lose" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="upgrade-win-title"
          >
            <button
              type="button"
              className="upgrade-win-close"
              aria-label="Закрыть"
              onClick={closeOutcomeModal}
            >
              ×
            </button>
            <p className={`upgrade-win-eyebrow${outcome.kind === "lose" ? " is-lose" : ""}`}>
              {outcome.kind === "win" ? "Вы выиграли" : "Вы проиграли"}
            </p>
            <h3 id="upgrade-win-title" className="upgrade-win-title">
              {outcome.gift.name}
            </h3>
            <div className="upgrade-win-card">
              <GiftLottie
                slug={outcome.gift.slug}
                nftId={outcome.gift.nftId}
                imageUrl={outcome.gift.imageUrl}
                className="upgrade-win-img"
              />
              <div className="upgrade-win-meta">
                <span className="upgrade-win-model">{outcome.gift.model}</span>
                <span className="upgrade-win-price">
                  #{outcome.gift.nftId} · {formatTon(outcome.ton)} TON
                  {outcome.kind === "lose" ? ` · шанс был ${outcome.chance}%` : ""}
                </span>
              </div>
            </div>
            <div className="upgrade-win-actions">
              {outcome.kind === "win" ? (
                <>
                  <button
                    type="button"
                    className="upgrade-win-btn upgrade-win-btn-upgrade"
                    onClick={onWinUpgrade}
                  >
                    Улучшить
                  </button>
                  <button
                    type="button"
                    className="upgrade-win-btn upgrade-win-btn-sell"
                    disabled={busy}
                    onClick={() => void onWinSell()}
                  >
                    {busy ? "Продаём…" : "Продать"}
                  </button>
                  <button
                    type="button"
                    className="upgrade-win-btn upgrade-win-btn-inv"
                    onClick={onWinInventory}
                  >
                    В инвентарь
                  </button>
                </>
              ) : (
                <button type="button" className="upgrade-win-btn upgrade-win-btn-retry" onClick={onLoseRetry}>
                  Повторить
                </button>
              )}
            </div>
          </div>
        </div>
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
                <p className="inv-sheet-text">Ставка — её цена задаёт шанс</p>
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
                    {inventory.map((g) => {
                      const ton = giftTonPrice(g.slug, g.multiplier, floors);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          className="upgrade-pick-card"
                          onClick={() => {
                            setSource(g);
                            setTarget(null);
                            setPreset(null);
                            setResult("");
                            setResultKind("");
                            setNeedleDeg(0);
                            setSheet(null);
                          }}
                        >
                          <GiftThumb url={g.imageUrl} className="upgrade-pick-img" />
                          <span className="upgrade-pick-name">{g.name}</span>
                          <span className="upgrade-pick-ton">{formatTon(ton)} TON</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <h3 className="inv-sheet-title">Цель улучшения</h3>
                <p className="inv-sheet-text">
                  {preset
                    ? `Пресет ${preset.id}: цели около ${formatTon(presetTargetBand(sourceTon, preset).ideal)} TON`
                    : "Чем дороже цель — тем меньше шанс"}
                </p>
                <div className="upgrade-pick-grid">
                  {filteredTargets.map((t) => {
                    const ton = giftTonPrice(t.slug, t.multiplier, floors);
                    const c = resolveUpgradeChance({
                      sourceTon,
                      targetTon: ton,
                      preset,
                    }).chance;
                    return (
                      <button
                        key={`${t.slug}-${t.nftId}`}
                        type="button"
                        className="upgrade-pick-card"
                        onClick={() => {
                          setTarget(t);
                          // Auto-bind nearest preset by chance for UX chips
                          if (!preset) {
                            const nearest = [...UPGRADE_PRESETS].sort(
                              (a, b) =>
                                Math.abs(presetNominalChance(a) - c) -
                                Math.abs(presetNominalChance(b) - c),
                            )[0];
                            if (nearest) setPreset(nearest);
                          }
                          setSheet(null);
                        }}
                      >
                        <GiftThumb url={t.imageUrl} className="upgrade-pick-img" />
                        <span className="upgrade-pick-name">{t.name}</span>
                        <span className="upgrade-pick-ton">
                          {formatTon(ton)} TON · {c}%
                        </span>
                      </button>
                    );
                  })}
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
