"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadAnimationJson } from "@/components/GiftLottie";
import { GiftCut, NftCut } from "@/components/NftCut";
import { TonCoin } from "@/components/TonCoin";
import { TonIcon } from "@/components/TonIcon";
import {
  isCaseSoundMuted,
  playCaseResult,
  playCaseTick,
  setCaseSoundMuted,
  unlockCaseSound,
} from "@/lib/caseSound";
import { saveClaimedGift, type ClaimedGift } from "@/lib/claimedGifts";
import { clock, useSecondsLeft } from "@/components/useCountdown";
import { FREE_CASE, type CaseDef, type CasePrize } from "@/lib/cases";
import { formatTon } from "@/lib/upgradeOdds";
import {
  GIFT_COLLECTIONS,
  giftImageUrl,
} from "@/lib/telegramGifts";
import type { SessionPlayer } from "@/lib/types";

type ApiCase = CaseDef & {
  rtp: number;
  winChance: number;
  giftChance: number;
  prizes: CasePrize[];
};

type OpenPrize = {
  id: string;
  kind: "ton" | "gift";
  value: number;
  profit: boolean;
  gift: {
    id?: string;
    slug: string;
    name: string;
    model: string;
    nftId: number;
    imageUrl: string;
    value: number;
  } | null;
};

type Outcome = {
  prize: OpenPrize;
  price: number;
  claimed: ClaimedGift | null;
};

type Tile = {
  key: string;
  kind: "ton" | "gift";
  value: number;
  profit: boolean;
  slug?: string;
  /** Set on the won item only, so the roll shows that exact collectible. */
  nftId?: number;
};

const TILE_W = 104;
const TILE_GAP = 8;
const STEP = TILE_W + TILE_GAP;
const WIN_INDEX = 34;
const STRIP_LEN = 44;
const SPIN_MS = 5200;
/** Time to look at the item under the marker before the result window. */
const LANDED_MS = 900;

type Rarity = "jackpot" | "rare" | "profit" | "loss";

/** Colour of an item against the case price; the free case is measured against 1 TON. */
function rarity(value: number, price: number): Rarity {
  price ||= 1;
  if (value >= price * 8) return "jackpot";
  if (value >= price * 2.5) return "rare";
  return value > price ? "profit" : "loss";
}

function pickPrize(prizes: CasePrize[]): CasePrize {
  let r = Math.random();
  for (const p of prizes) {
    r -= p.chance;
    if (r <= 0) return p;
  }
  return prizes[prizes.length - 1]!;
}

function tileForPrize(p: CasePrize, price: number, key: string): Tile {
  return { key, kind: p.kind, value: p.value, profit: p.value > price, slug: p.slug };
}

function buildStrip(c: ApiCase, winner: OpenPrize | null): Tile[] {
  const tiles: Tile[] = [];
  for (let i = 0; i < STRIP_LEN; i += 1) {
    if (winner && i === WIN_INDEX) {
      tiles.push({
        key: `w-${i}`,
        kind: winner.kind,
        value: winner.value,
        profit: winner.profit,
        slug: winner.gift?.slug,
        nftId: winner.gift?.nftId,
      });
    } else {
      tiles.push(tileForPrize(pickPrize(c.prizes), c.price, `t-${i}`));
    }
  }
  return tiles;
}

function pct(n: number): string {
  const v = n * 100;
  if (v >= 10) return `${v.toFixed(0)}%`;
  if (v >= 1) return `${v.toFixed(1)}%`;
  if (v >= 0.1) return `${v.toFixed(2)}%`;
  return `${v.toFixed(3)}%`;
}

function PrizeTile({ tile, price, landed }: { tile: Tile; price: number; landed: boolean }) {
  return (
    <div className={`case-tile is-${rarity(tile.value, price)}${landed ? " is-landed" : ""}`}>
      {tile.kind !== "gift" || !tile.slug ? (
        <TonCoin className="case-tile-img" />
      ) : tile.nftId ? (
        <NftCut slug={tile.slug} nftId={tile.nftId} className="case-tile-img" />
      ) : (
        <GiftCut slug={tile.slug} className="case-tile-img" />
      )}
      <span className="case-tile-val">{formatTon(tile.value)}</span>
    </div>
  );
}

/** Big picture of the case: its cover gift with its two most valuable other gifts. */
function CaseHero({ c }: { c: ApiCase }) {
  const sides = [...c.prizes]
    .sort((a, b) => b.value - a.value)
    .filter((p) => p.kind === "gift" && p.slug && p.slug !== c.coverSlug)
    .slice(0, 2);
  return (
    <span className="case-hero" aria-hidden>
      <span className="case-rays" />
      {sides.map((p, i) => (
        <GiftCut key={p.id} slug={p.slug!} className={`case-hero-side is-${i === 0 ? "left" : "right"}`} />
      ))}
      <GiftCut slug={c.coverSlug} className="case-hero-main" />
    </span>
  );
}

export function CasesScreen({
  selectedId,
  onSelect,
  player,
  onPlayerUpdate,
  onOpenInventory,
  onOpenWallet,
  onUpgrade,
  onStatus,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  player: SessionPlayer;
  onPlayerUpdate: (p: SessionPlayer) => void;
  onOpenInventory: () => void;
  onOpenWallet: () => void;
  onUpgrade: (gift: ClaimedGift) => void;
  onStatus: (text: string) => void;
}) {
  const [cases, setCases] = useState<ApiCase[]>([]);
  const [loadError, setLoadError] = useState("");
  const [strip, setStrip] = useState<Tile[]>([]);
  const [shift, setShift] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [landed, setLanded] = useState(false);
  const [muted, setMuted] = useState(false);
  /** When the free case may be opened again (ms since the epoch). */
  const [freeAt, setFreeAt] = useState(0);
  const freeLeft = useSecondsLeft(freeAt);

  useEffect(() => setMuted(isCaseSoundMuted()), []);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const tickFrame = useRef<number | null>(null);
  const revealTimer = useRef<number | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pendingPlayer = useRef<SessionPlayer | null>(null);
  const finishTimer = useRef<number | null>(null);
  const pendingOutcome = useRef<Outcome | null>(null);
  const onPlayerUpdateRef = useRef(onPlayerUpdate);
  useEffect(() => {
    onPlayerUpdateRef.current = onPlayerUpdate;
  }, [onPlayerUpdate]);

  const selected = useMemo(
    () => cases.find((c) => c.id === selectedId) ?? null,
    [cases, selectedId],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/cases", { cache: "no-store" });
        const data = (await res.json()) as {
          cases?: ApiCase[];
          freeWaitMs?: number;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.cases) {
          setLoadError("Не удалось загрузить кейсы");
          return;
        }
        setCases(data.cases);
        setFreeAt(Date.now() + (data.freeWaitMs ?? 0));
      } catch {
        if (!cancelled) setLoadError("Не удалось загрузить кейсы");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (finishTimer.current) window.clearTimeout(finishTimer.current);
      if (revealTimer.current) window.clearTimeout(revealTimer.current);
      if (tickFrame.current) window.cancelAnimationFrame(tickFrame.current);
      if (pendingPlayer.current) {
        onPlayerUpdateRef.current(pendingPlayer.current);
        pendingPlayer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedId || busy) return;
    const c = cases.find((x) => x.id === selectedId);
    if (c) {
      setAnimate(false);
      setShift(0);
      setStrip(buildStrip(c, null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, cases]);

  const showIdleStrip = useCallback((c: ApiCase) => {
    setAnimate(false);
    setShift(0);
    setStrip(buildStrip(c, null));
  }, []);

  function selectCase(c: ApiCase) {
    if (busy) return;
    setLanded(false);
    onSelect(c.id);
    setError("");
    setOutcome(null);
    showIdleStrip(c);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function stopTicking() {
    if (tickFrame.current) window.cancelAnimationFrame(tickFrame.current);
    tickFrame.current = null;
  }

  /** Clicks once per item that passes the marker, read from the live CSS transform. */
  function startTicking() {
    stopTicking();
    let last = -1;
    const step = () => {
      const track = trackRef.current;
      const viewport = viewportRef.current;
      if (track && viewport) {
        const x = -new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
        const index = Math.floor((x + viewport.clientWidth / 2) / STEP);
        if (last >= 0 && index !== last && !isCaseSoundMuted()) {
          playCaseTick();
          window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
        }
        last = index;
      }
      tickFrame.current = window.requestAnimationFrame(step);
    };
    tickFrame.current = window.requestAnimationFrame(step);
  }

  function finishSpin() {
    if (finishTimer.current) {
      window.clearTimeout(finishTimer.current);
      finishTimer.current = null;
    }
    // Both the transition end and the fallback timer land here; only the first counts.
    const result = pendingOutcome.current;
    if (!result) return;
    pendingOutcome.current = null;
    stopTicking();
    setLanded(true);
    if (!isCaseSoundMuted()) playCaseResult(result.price ? result.prize.profit : result.prize.value >= 1);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
    if (pendingPlayer.current) {
      onPlayerUpdateRef.current(pendingPlayer.current);
      pendingPlayer.current = null;
    }
    revealTimer.current = window.setTimeout(() => {
      setOutcome(result);
      setBusy(false);
    }, LANDED_MS);
  }

  async function openCase() {
    if (!selected || busy) return;
    if (player.wallet.ton < selected.price) {
      setError(`Не хватает TON — нужно ${formatTon(selected.price)}`);
      return;
    }
    setError("");
    setOutcome(null);
    setLanded(false);
    setBusy(true);
    unlockCaseSound();
    try {
      const res = await fetch("/api/cases/open", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: selected.id }),
      });
      const data = (await res.json()) as {
        error?: string;
        prize?: OpenPrize;
        player?: SessionPlayer;
        waitMs?: number;
      };
      if (!res.ok || !data.prize || !data.player) {
        if (data.error === "free_wait") setFreeAt(Date.now() + (data.waitMs ?? 0));
        setError(
          data.error === "insufficient_balance"
            ? "Не хватает TON на балансе"
            : data.error === "rate_limited"
              ? "Слишком часто — подождите секунду"
              : data.error === "free_wait"
                ? "Бесплатный кейс сегодня уже открыт"
                : data.error === "telegram_required"
                  ? "Бесплатный кейс доступен только из Telegram"
                  : "Не удалось открыть кейс",
        );
        setBusy(false);
        return;
      }

      let claimed: ClaimedGift | null = null;
      if (data.prize.kind === "gift" && data.prize.gift) {
        const g = data.prize.gift;
        claimed = {
          id: g.id ?? `case_${Date.now()}_${g.nftId}`,
          slug: g.slug,
          name: g.name,
          model: g.model,
          nftId: g.nftId,
          imageUrl: g.imageUrl,
          multiplier: Math.round((g.value / 10) * 100) / 100,
          claimedAt: Date.now(),
        };
        saveClaimedGift(claimed);
      }

      // the server counts the day from this opening
      if (selected.id === FREE_CASE.id) setFreeAt(Date.now() + 24 * 3600 * 1000);

      pendingPlayer.current = data.player;
      pendingOutcome.current = {
        prize: data.prize,
        price: selected.price,
        claimed,
      };

      // Have the won item ready before the roll reaches it (don't stall on a slow network).
      if (data.prize.gift) {
        await Promise.race([
          loadAnimationJson(data.prize.gift.slug, data.prize.gift.nftId),
          new Promise((resolve) => window.setTimeout(resolve, 2500)),
        ]);
      }

      const tiles = buildStrip(selected, data.prize);
      setAnimate(false);
      setShift(0);
      setStrip(tiles);

      const vw = viewportRef.current?.clientWidth ?? 320;
      const jitter = (Math.random() - 0.5) * (TILE_W - 24);
      const target = WIN_INDEX * STEP + TILE_W / 2 - vw / 2 + jitter;

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setAnimate(true);
          setShift(-target);
          startTicking();
        });
      });
      finishTimer.current = window.setTimeout(finishSpin, SPIN_MS + 500);
    } catch {
      setError("Нет связи — попробуйте ещё раз");
      setBusy(false);
    }
  }

  function closeOutcome() {
    setOutcome(null);
    setLanded(false);
    if (selected) showIdleStrip(selected);
  }

  function toInventory() {
    setOutcome(null);
    onOpenInventory();
  }

  function upgradeWon() {
    const gift = outcome?.claimed;
    setOutcome(null);
    if (gift) onUpgrade(gift);
  }

  if (!selected) {
    return (
      <section className="fade-up px-4 pb-4 pt-1">
        <h2 className="section-title">Кейсы</h2>
        <p className="mb-3 text-xs text-[var(--muted)]">
          Открывай за TON · выпадает подарок или TON. В среднем возврат ~90%,
          чаще — минус.
        </p>
        {loadError ? (
          <p className="mt-6 text-center text-sm text-[var(--muted)]">
            {loadError}
          </p>
        ) : cases.length === 0 ? (
          <p className="mt-6 text-center text-sm text-[var(--muted)]">
            Загрузка…
          </p>
        ) : (
          <div className="cases-grid">
            {cases.map((c, i) => (
              <button
                key={c.id}
                type="button"
                className={`case-card${
                  c.id === FREE_CASE.id
                    ? " is-wide is-free"
                    : // the free case takes a row of its own, so count the paid ones
                      i === cases.length - 1 && (cases.length - 1) % 2
                      ? " is-wide"
                      : ""
                }`}
                style={{ ["--case-accent" as string]: c.accent }}
                onClick={() => selectCase(c)}
              >
                <span className="case-card-top">до {formatTon(Math.max(...c.prizes.map((p) => p.value)))} TON</span>
                <CaseHero c={c} />
                <span className="case-card-name">{c.name}</span>
                <span className="case-card-meta">{c.price ? `шанс плюса ${pct(c.winChance)}` : c.tagline}</span>
                <span className="case-card-price">
                  {c.price ? (
                    <>
                      <TonIcon size={16} /> {formatTon(c.price)} TON
                    </>
                  ) : freeLeft ? (
                    `через ${clock(freeLeft)}`
                  ) : (
                    "Бесплатно"
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }

  const prizes = [...selected.prizes].sort((a, b) => b.value - a.value);
  const free = selected.id === FREE_CASE.id;

  return (
    <section
      className="fade-up px-4 pb-4 pt-1"
      style={{ ["--case-accent" as string]: selected.accent }}
    >
      <div className="case-banner">
        <CaseHero c={selected} />
        <button type="button" className="case-round is-back" disabled={busy} aria-label="Все кейсы" onClick={() => onSelect(null)}>
          ‹
        </button>
        <button
          type="button"
          className="case-round is-sound"
          aria-label={muted ? "Включить звук" : "Выключить звук"}
          aria-pressed={!muted}
          onClick={() => {
            setCaseSoundMuted(!muted);
            setMuted(!muted);
          }}
        >
          {muted ? "🔇" : "🔊"}
        </button>
        <h2 className="case-banner-name">{selected.name}</h2>
        <p className="case-banner-tag">{selected.tagline}</p>
      </div>

      <div
        className={`case-roll${busy ? " is-spinning" : ""}`}
        ref={viewportRef}
      >
        <div className="case-marker" aria-hidden />
        <div
          ref={trackRef}
          className={`case-track${animate ? " is-animating" : ""}${landed ? " is-landed" : ""}`}
          style={{
            transform: `translate3d(${shift}px,0,0)`,
            transitionDuration: animate ? `${SPIN_MS}ms` : "0ms",
          }}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && busy) finishSpin();
          }}
        >
          {strip.map((tile, i) => (
            <PrizeTile key={tile.key} tile={tile} price={selected.price} landed={landed && i === WIN_INDEX} />
          ))}
        </div>
      </div>

      <button
        type="button"
        className="case-open"
        disabled={busy || (free && freeLeft > 0)}
        onClick={() => void openCase()}
      >
        {busy ? (
          "Открываем…"
        ) : free ? (
          freeLeft ? `Следующий через ${clock(freeLeft)}` : "Открыть бесплатно"
        ) : (
          <>
            Открыть за <TonIcon size={18} /> {formatTon(selected.price)} TON
          </>
        )}
      </button>
      <p className="mt-2 text-center text-xs text-[var(--muted)]">
        Баланс: {formatTon(player.wallet.ton)} TON
        {free ? null : ` · возврат кейса ~${Math.round(selected.rtp * 100)}% · плюс ${pct(selected.winChance)}`}
      </p>
      {error ? (
        <p
          className="mt-2 text-center text-sm text-[var(--gold)]"
          role="status"
        >
          {error}
          {error.startsWith("Не хватает") ? (
            <>
              {" "}
              <button
                type="button"
                className="case-link"
                onClick={onOpenWallet}
              >
                Пополнить
              </button>
            </>
          ) : null}
        </p>
      ) : null}

      <h3 className="case-sub">Что внутри</h3>
      <ul className="case-prizes">
        {prizes.map((p) => (
          <PrizeRow key={p.id} prize={p} price={selected.price} />
        ))}
      </ul>

      {outcome
        ? createPortal(
            <div className="upgrade-win-backdrop" role="presentation">
              <div
                className={`upgrade-win-modal case-modal${outcome.prize.profit ? "" : " is-lose"}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="case-win-title"
              >
                <button
                  type="button"
                  className="upgrade-win-close"
                  aria-label="Закрыть"
                  onClick={closeOutcome}
                >
                  ×
                </button>
                <p
                  className={`upgrade-win-eyebrow${outcome.prize.profit ? "" : " is-lose"}`}
                >
                  {!outcome.price ? "Ваш приз" : outcome.prize.profit ? "Вы в плюсе" : "Не повезло"}
                </p>
                <h3 id="case-win-title" className="upgrade-win-title">
                  {outcome.prize.gift
                    ? outcome.prize.gift.name
                    : `${formatTon(outcome.prize.value)} TON`}
                </h3>
                <div className={`case-win is-${rarity(outcome.prize.value, outcome.price)}`}>
                  <div className="case-win-stage">
                    <span className="case-rays" />
                    {outcome.prize.gift ? (
                      <NftCut
                        slug={outcome.prize.gift.slug}
                        nftId={outcome.prize.gift.nftId}
                        animated
                        className="case-win-item"
                      />
                    ) : (
                      <TonCoin className="case-win-item is-coin" />
                    )}
                  </div>
                  <div className="upgrade-win-meta">
                    <span className="upgrade-win-model">
                      {outcome.prize.gift
                        ? outcome.prize.gift.model
                        : "TON на баланс"}
                    </span>
                    <span className="upgrade-win-price">
                      {outcome.prize.gift
                        ? `#${outcome.prize.gift.nftId} · `
                        : ""}
                      {formatTon(outcome.prize.value)} TON
                      {outcome.price
                        ? ` · ${outcome.prize.value - outcome.price >= 0 ? "+" : "−"}${formatTon(Math.abs(outcome.prize.value - outcome.price))} к цене кейса`
                        : ""}
                    </span>
                  </div>
                </div>
                <div className="upgrade-win-actions">
                  {outcome.claimed ? (
                    <>
                      <button
                        type="button"
                        className="upgrade-win-btn upgrade-win-btn-upgrade"
                        onClick={upgradeWon}
                      >
                        Улучшить
                      </button>
                      <button
                        type="button"
                        className="upgrade-win-btn upgrade-win-btn-inv"
                        onClick={toInventory}
                      >
                        В инвентарь
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    className="upgrade-win-btn upgrade-win-btn-retry"
                    onClick={() => {
                      onStatus("");
                      closeOutcome();
                    }}
                  >
                    {outcome.price ? "Ещё раз" : "Понятно"}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}

function PrizeRow({ prize, price }: { prize: CasePrize; price: number }) {
  return (
    <li className={`case-prize is-${rarity(prize.value, price)}`}>
      <span className="case-prize-icon">
        {prize.kind === "gift" && prize.slug ? (
          <GiftCut slug={prize.slug} />
        ) : (
          <TonCoin />
        )}
      </span>
      <span className="case-prize-val">{formatTon(prize.value)} TON</span>
      <span className="case-prize-chance">{pct(prize.chance)}</span>
    </li>
  );
}
