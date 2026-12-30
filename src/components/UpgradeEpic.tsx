"use client";

import { GiftStill } from "@/components/GiftLottie";
import { TonIcon } from "@/components/TonIcon";
import { UpgradeOutcome, type GiftSpot } from "@/components/UpgradeOutcome";
import { SourcePicker, TargetPicker, type SortOrder } from "@/components/UpgradePickers";
import { SPIN_EASE, UpgradeWheel } from "@/components/UpgradeWheel";
import {
  isCaseSoundMuted,
  loadSpinMusic,
  playSpinMusic,
  playWheelSpin,
  unlockCaseSound,
} from "@/lib/caseSound";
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
  greenSector,
  type UpgradePresetDef,
} from "@/lib/upgradeOdds";

type Preset = UpgradePresetDef;

const SPIN_MS = 2800;
/** Lets the pointer be seen where it stopped before the result covers it. */
const REVEAL_MS = 350;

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
  const commons = GIFT_COLLECTIONS.filter((c) => c.tier === "common");
  return Promise.all([...midRare, ...commons].map((c) => pickTarget(c)));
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
  const [targetPool, setTargetPool] = useState<UpgradeTarget[]>(buildTargetPoolSync);
  const [order, setOrder] = useState<SortOrder>("asc");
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
    from?: GiftSpot;
  }>(null);
  const wheelBox = useRef<HTMLElement>(null);
  const stopSpinSound = useRef<(() => void) | null>(null);
  const spinDegrees = useRef(0);
  const spinTimer = useRef<number | null>(null);

  useEffect(() => {
    setSource(initialGift);
    setResult("");
    setResultKind("");
  }, [initialGift?.id]);

  useEffect(() => {
    void loadSpinMusic();
    return () => {
      if (spinTimer.current) window.clearTimeout(spinTimer.current);
      stopSpinSound.current?.(); // leaving mid-spin silences the wheel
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
    if (sheet !== "source") return;
    setInventory(loadClaimedGifts());
    void syncClaimedGiftsFromServer().then((fresh) => {
      if (fresh) setInventory(fresh);
    });
  }, [sheet]);

  useEffect(() => {
    let cancelled = false;
    void buildTargetPool().then((pool) => {
      if (!cancelled) setTargetPool(pool);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const sourceTon = source ? giftTonPrice(source.slug, source.multiplier, floors) : 0;
  const targetTon = target ? giftTonPrice(target.slug, target.multiplier, floors) : 0;

  const odds = useMemo(
    () => resolveUpgradeChance({ sourceTon, targetTon, preset }),
    [sourceTon, targetTon, preset],
  );

  const chance = source && target ? odds.chance : preset ? presetNominalChance(preset) : 0;
  const ready = Boolean(source && target && chance > 0);

  function selectPreset(next: Preset) {
    if (!source || busy) return;
    const { ideal } = presetTargetBand(sourceTon, next);
    const priced = targetPool.map((t) => ({ t, ton: giftTonPrice(t.slug, t.multiplier, floors) }));
    const best = priced
      .filter(({ ton }) => targetFitsPreset(sourceTon, ton, next))
      .sort((a, b) => Math.abs(a.ton - ideal) - Math.abs(b.ton - ideal))[0];
    setPreset(next);
    setTarget(best?.t ?? null);
    setResult(best ? "" : `Под ${next.id} сейчас нет подарка`);
    setResultKind("");
    setNeedleDeg(greenSector(presetNominalChance(next)).start);
  }

  /** A win goes to the inventory, a loss burns the stake; either way the slots empty. */
  function settle(src: ClaimedGift, prize: ClaimedGift | null) {
    removeClaimedGift(src.id);
    if (prize) saveClaimedGift(prize);
    setSource(null);
    setTarget(null);
    setPreset(null);
  }

  async function rollUpgrade() {
    if (!ready || !source || !target || busy) return;

    const live = resolveUpgradeChance({ sourceTon, targetTon, preset });
    if (!(live.chance > 0)) return;

    unlockCaseSound(); // inside the tap, or the win sounds stay silent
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
    spinDegrees.current = base + turns * 360 + land - from;
    setNeedleDeg(base + turns * 360 + land);

    if (spinTimer.current != null) window.clearTimeout(spinTimer.current);
    spinTimer.current = window.setTimeout(() => {
      setSpinning(false);
      if (win && prizeGift) {
        const prize: ClaimedGift = {
          id: prizeGift.id,
          slug: prizeGift.slug,
          name: prizeGift.name,
          model: prizeGift.model,
          nftId: prizeGift.nftId,
          imageUrl: prizeGift.imageUrl,
          multiplier: prizeGift.multiplier,
          claimedAt: prizeGift.claimedAt,
        };
        settle(source, prize);
        setOutcome({ kind: "win", gift: prize, ton: wonTon, chance: realChance });
      } else {
        // measured before settle() takes the gift off the wheel
        const box = wheelBox.current?.querySelector(".uw-mini")?.getBoundingClientRect();
        const from = box
          ? { x: box.left + box.width / 2, y: box.top + box.height / 2, size: box.width }
          : undefined;
        settle(source, null);
        setOutcome({ kind: "lose", gift: source, ton: lostTon, chance: realChance, from });
      }
      setBusy(false);
      spinTimer.current = null;
    }, SPIN_MS + REVEAL_MS);
  }

  const ctaLabel = !source
    ? "Выберите подарки для улучшения"
    : !target
      ? "Выберите цель"
      : busy
        ? "Крутим…"
        : `Улучшить · ${chance}%`;

  const slot = (gift: { slug: string; nftId: number; imageUrl: string; name: string }, ton: number) => (
    <>
      <GiftStill key={gift.imageUrl} slug={gift.slug} nftId={gift.nftId} imageUrl={gift.imageUrl} className="upgrade-slot-img" />
      <span className="upgrade-slot-title">{gift.name}</span>
      <span className="upgrade-slot-price">
        <TonIcon size={13} />
        {formatTon(ton)}
      </span>
    </>
  );

  return (
    <section ref={wheelBox} className="upgrade-epic fade-up">
      <UpgradeWheel
        chance={chance}
        needleDeg={needleDeg}
        spinning={spinning}
        spinMs={SPIN_MS}
        onSpinStart={() => {
          if (isCaseSoundMuted()) return;
          const stopClicks = playWheelSpin(spinDegrees.current, SPIN_MS / 1000, SPIN_EASE);
          const stopMusic = playSpinMusic(SPIN_MS / 1000);
          stopSpinSound.current = () => {
            stopClicks();
            stopMusic();
          };
        }}
        source={source}
        target={target}
      />

      <div className="upgrade-slots">
        <button
          type="button"
          className={`upgrade-slot${source ? " is-filled" : " is-active"}`}
          onClick={() => !busy && setSheet("source")}
          disabled={busy}
        >
          {source ? (
            slot(source, sourceTon)
          ) : (
            <>
              <span className="upgrade-slot-plus">+</span>
              <span className="upgrade-slot-title">Выберите подарки</span>
              <span className="upgrade-slot-sub">Из вашего инвентаря</span>
            </>
          )}
        </button>

        <span className="upgrade-slot-arrow" aria-hidden>
          ➜
        </span>

        <button
          type="button"
          className={`upgrade-slot${target ? " is-filled is-target" : source ? " is-active" : ""}`}
          onClick={() => source && !busy && setSheet("target")}
          disabled={!source || busy}
        >
          {target ? (
            slot(target, targetTon)
          ) : (
            <>
              <span className="upgrade-slot-plus">+</span>
              <span className="upgrade-slot-title">Выберите цель</span>
              <span className="upgrade-slot-sub">Что хочешь выбить</span>
            </>
          )}
        </button>
      </div>

      <div className="upgrade-presets" role="group" aria-label="Множитель и шанс">
        {UPGRADE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`upgrade-preset${preset?.id === p.id ? " is-on" : ""}`}
            disabled={!source || busy}
            onClick={() => selectPreset(p)}
          >
            <span className="upgrade-preset-main">{p.id}</span>
            <span className="upgrade-preset-sub">
              {target && preset?.id === p.id ? chance : presetNominalChance(p)}%
            </span>
          </button>
        ))}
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
        <p className={`upgrade-epic-result${resultKind === "lose" ? " is-lose" : ""}`} role="status">
          {result}
        </p>
      ) : null}

      {outcome ? <UpgradeOutcome {...outcome} onDone={() => setOutcome(null)} /> : null}

      {sheet === "source" ? (
        <SourcePicker
          gifts={inventory}
          floors={floors}
          selectedId={source?.id ?? null}
          onPick={(g) => {
            setSource(g);
            setTarget(null);
            setPreset(null);
            setResult("");
            setResultKind("");
            setNeedleDeg(0);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
          onOpenInventory={() => {
            setSheet(null);
            onOpenInventory();
          }}
        />
      ) : null}

      {sheet === "target" ? (
        <TargetPicker
          pool={targetPool}
          floors={floors}
          sourceTon={sourceTon}
          selected={target?.slug ?? null}
          order={order}
          onOrder={setOrder}
          onPick={(t) => {
            setTarget(t);
            setPreset(null);
            setResult("");
            setResultKind("");
            setNeedleDeg(0);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </section>
  );
}
