"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CaseResult, type OpenPrize, type WonPrize } from "@/components/CaseResult";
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
import { forgetAnswer, lastAnswer, loadScreen } from "@/lib/screenData";
import { clock, useSecondsLeft } from "@/components/useCountdown";
import { CASE_COUNTS, caseRarity, FREE_CASE, type CaseDef, type CasePrize } from "@/lib/cases";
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

type Outcome = {
  won: WonPrize[];
  price: number;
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

// one case rolls sideways; several roll downwards in reels side by side
const TILE_W = 104;
const TILE_H = 96;
const TILE_GAP = 8;
const REEL_H: Record<number, number> = { 3: 232, 6: 172 };
const WIN_INDEX = 34;
const STRIP_LEN = 44;
/** Time to look at the item under the marker before the result window. */
const LANDED_MS = 900;
const SKIPPED_MS = 300;

/** How long the reel `index` of `count` rolls; they stop one after another. */
function spinMs(index: number, count: number) {
  return count === 1 ? 5200 : 4200 + index * (count === 3 ? 450 : 260);
}

/** Track offset that puts tile `index` under the marker. */
function offsetOf(index: number, count: number, window: number) {
  const size = count === 1 ? TILE_W : TILE_H;
  return index * (size + TILE_GAP) + size / 2 - window / 2;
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

function buildStrip(c: ApiCase, winner: OpenPrize | null = null): Tile[] {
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
    <div className={`case-tile is-${caseRarity(tile.value, price)}${landed ? " is-landed" : ""}`}>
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
  onRolling,
  onOpenInventory,
  onOpenWallet,
  onUpgrade,
  onStatus,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  player: SessionPlayer;
  onPlayerUpdate: (p: SessionPlayer) => void;
  /** True from the tap until the result lands: the shown balance is held back meanwhile. */
  onRolling: (rolling: boolean) => void;
  onOpenInventory: () => void;
  onOpenWallet: () => void;
  onUpgrade: (gift: ClaimedGift) => void;
  onStatus: (text: string) => void;
}) {
  const [cases, setCases] = useState<ApiCase[]>([]);
  const [loadError, setLoadError] = useState("");
  const [count, setCount] = useState<number>(1);
  const [reels, setReels] = useState<Tile[][]>([]);
  const [shifts, setShifts] = useState<number[]>([]);
  const [animate, setAnimate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [landed, setLanded] = useState(false);
  const [muted, setMuted] = useState(false);
  /** When the free case may be opened again (ms since the epoch). */
  const [freeAt, setFreeAt] = useState(0);
  const freeLeft = useSecondsLeft(freeAt);

  useEffect(() => setMuted(isCaseSoundMuted()), []);

  const trackRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tickFrame = useRef<number | null>(null);
  const revealTimer = useRef<number | null>(null);

  const viewportRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pendingPlayer = useRef<SessionPlayer | null>(null);
  const finishTimer = useRef<number | null>(null);
  const pendingOutcome = useRef<Outcome | null>(null);
  /** Skip was pressed during the current opening. */
  const skipRef = useRef(false);
  /** Ends the wait for the won item's picture early. */
  const stopWaiting = useRef<(() => void) | null>(null);
  const rolling = useRef(false);
  /** The result that has landed and is waiting to be shown. */
  const landedOutcome = useRef<Outcome | null>(null);
  const onPlayerUpdateRef = useRef(onPlayerUpdate);
  const onRollingRef = useRef(onRolling);
  useEffect(() => {
    onPlayerUpdateRef.current = onPlayerUpdate;
    onRollingRef.current = onRolling;
  }, [onPlayerUpdate, onRolling]);

  const selected = useMemo(
    () => cases.find((c) => c.id === selectedId) ?? null,
    [cases, selectedId],
  );

  useEffect(() => {
    let cancelled = false;
    type Reply = { cases?: ApiCase[]; freeWaitMs?: number };
    function show(data: Reply, at: number) {
      setCases(data.cases!);
      // counted from when the server said it, not from now
      setFreeAt(at + (data.freeWaitMs ?? 0));
    }
    const last = lastAnswer<Reply>("/api/cases");
    if (last) show(last.data, last.at);
    (async () => {
      try {
        const { ok, data } = await loadScreen<Reply>("/api/cases");
        if (cancelled) return;
        if (!ok || !data.cases) {
          if (!last) setLoadError("Не удалось загрузить кейсы");
          return;
        }
        show(data, lastAnswer("/api/cases")?.at ?? Date.now());
      } catch {
        if (!cancelled && !last) setLoadError("Не удалось загрузить кейсы");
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
      onRollingRef.current(false);
      if (pendingPlayer.current) {
        onPlayerUpdateRef.current(pendingPlayer.current);
        pendingPlayer.current = null;
      }
    };
  }, []);

  /** Fresh, still reels for a case. */
  function showIdle(c: ApiCase, amount: number) {
    const n = c.id === FREE_CASE.id ? 1 : amount;
    setAnimate(false);
    setReels(Array.from({ length: n }, () => buildStrip(c)));
    // one case starts at its first tile; a reel starts with a tile in the middle
    setShifts(Array.from({ length: n }, () => (n === 1 ? 0 : -offsetOf(1, n, REEL_H[n]!))));
  }

  useEffect(() => {
    // once per case: a refreshed list must not reset reels that are in use
    if (selected && !busy) showIdle(selected, count);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  function selectCase(c: ApiCase) {
    if (busy) return;
    setLanded(false);
    onSelect(c.id);
    setError("");
    setOutcome(null);
    showIdle(c, count);
  }

  function chooseCount(amount: number) {
    if (busy || !selected) return;
    setCount(amount);
    setLanded(false);
    setError("");
    showIdle(selected, amount);
  }

  function stopTicking() {
    if (tickFrame.current) window.cancelAnimationFrame(tickFrame.current);
    tickFrame.current = null;
  }

  /** Clicks once per item that passes the marker of the last reel, read from its live transform. */
  function startTicking(amount: number) {
    stopTicking();
    let last = -1;
    const step = () => {
      const track = trackRefs.current[amount - 1];
      const viewport = viewportRefs.current[amount - 1];
      if (track && viewport) {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(track).transform);
        const passed =
          amount === 1 ? -matrix.m41 + viewport.clientWidth / 2 : -matrix.m42 + viewport.clientHeight / 2;
        const index = Math.floor(passed / ((amount === 1 ? TILE_W : TILE_H) + TILE_GAP));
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

  function reveal() {
    if (revealTimer.current) window.clearTimeout(revealTimer.current);
    revealTimer.current = null;
    const result = landedOutcome.current;
    if (!result) return;
    landedOutcome.current = null;
    setOutcome(result);
    setBusy(false);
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
    rolling.current = false;
    stopTicking();
    setLanded(true);
    onRollingRef.current(false);
    const total = result.won.reduce((sum, w) => sum + w.prize.value, 0);
    if (!isCaseSoundMuted()) {
      playCaseResult(result.price ? total > result.price * result.won.length : total >= 1);
    }
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
    if (pendingPlayer.current) {
      onPlayerUpdateRef.current(pendingPlayer.current);
      pendingPlayer.current = null;
    }
    landedOutcome.current = result;
    revealTimer.current = window.setTimeout(reveal, skipRef.current ? SKIPPED_MS : LANDED_MS);
  }

  function skip() {
    if (!busy || skipRef.current) return;
    skipRef.current = true;
    setSkipped(true);
    stopWaiting.current?.();
    if (rolling.current) {
      // without the transition the tracks jump to where they were heading
      setAnimate(false);
      finishSpin();
    } else {
      reveal();
    }
  }

  async function openCase() {
    if (!selected || busy) return;
    const amount = selected.id === FREE_CASE.id ? 1 : count;
    const cost = selected.price * amount;
    if (player.wallet.ton < cost) {
      setError(`Не хватает TON — нужно ${formatTon(cost)}`);
      return;
    }
    // reels left where the last roll stopped start over
    if (landed) showIdle(selected, amount);
    setError("");
    setOutcome(null);
    setLanded(false);
    setSkipped(false);
    skipRef.current = false;
    setBusy(true);
    unlockCaseSound();
    // the price leaves the shown balance on the tap, not when the roll ends
    const withTon = (p: SessionPlayer, ton: number): SessionPlayer => ({
      ...p,
      wallet: { ...p.wallet, ton: Math.round(ton * 1e6) / 1e6 },
    });
    onRolling(true);
    if (cost) onPlayerUpdate(withTon(player, player.wallet.ton - cost));
    try {
      const res = await fetch("/api/cases/open", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: selected.id, count: amount }),
      });
      const data = (await res.json()) as {
        error?: string;
        prizes?: OpenPrize[];
        player?: SessionPlayer;
        waitMs?: number;
      };
      if (!res.ok || !data.prizes?.length || !data.player) {
        if (data.error === "free_wait") {
          setFreeAt(Date.now() + (data.waitMs ?? 0));
          forgetAnswer("/api/cases");
        }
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
        // nothing was charged
        onRolling(false);
        onPlayerUpdate(player);
        return;
      }

      const won = data.prizes.map((prize, i): WonPrize => {
        const g = prize.kind === "gift" ? prize.gift : null;
        if (!g) return { prize, claimed: null };
        const claimed: ClaimedGift = {
          id: g.id ?? `case_${Date.now()}_${i}_${g.nftId}`,
          slug: g.slug,
          name: g.name,
          model: g.model,
          nftId: g.nftId,
          imageUrl: g.imageUrl,
          multiplier: Math.round((g.value / 10) * 100) / 100,
          claimedAt: Date.now(),
        };
        saveClaimedGift(claimed);
        return { prize, claimed };
      });

      // the server counts the day from this opening
      if (selected.id === FREE_CASE.id) {
        setFreeAt(Date.now() + 24 * 3600 * 1000);
        forgetAnswer("/api/cases");
      }

      // won TON comes back once the roll stops on it
      const tonWon = data.prizes.reduce((sum, p) => sum + (p.gift ? 0 : p.value), 0);
      onPlayerUpdate(withTon(data.player, data.player.wallet.ton - tonWon));
      pendingPlayer.current = data.player;
      pendingOutcome.current = { won, price: selected.price };

      // Have the won items ready before the roll reaches them (don't stall on a slow network).
      const art = data.prizes.flatMap((p) => (p.gift ? [loadAnimationJson(p.gift.slug, p.gift.nftId)] : []));
      if (art.length && !skipRef.current) {
        await Promise.race([
          Promise.all(art),
          new Promise<void>((resolve) => {
            stopWaiting.current = resolve;
            // several reels start sooner: their pictures can arrive as they roll
            window.setTimeout(resolve, amount === 1 ? 2500 : 900);
          }),
        ]);
        stopWaiting.current = null;
      }

      setAnimate(false);
      setShifts(Array.from({ length: amount }, () => (amount === 1 ? 0 : -offsetOf(1, amount, REEL_H[amount]!))));
      setReels(data.prizes.map((p) => buildStrip(selected, p)));

      const windowSize = amount === 1 ? (viewportRefs.current[0]?.clientWidth ?? 320) : REEL_H[amount]!;
      const room = (amount === 1 ? TILE_W : TILE_H) - 24;
      const targets = data.prizes.map(
        () => -(offsetOf(WIN_INDEX, amount, windowSize) + (Math.random() - 0.5) * room),
      );

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (skipRef.current) {
            setShifts(targets);
            finishSpin();
            return;
          }
          rolling.current = true;
          setAnimate(true);
          setShifts(targets);
          startTicking(amount);
          finishTimer.current = window.setTimeout(finishSpin, spinMs(amount - 1, amount) + 500);
        });
      });
    } catch {
      setError("Нет связи — попробуйте ещё раз");
      setBusy(false);
      onRolling(false);
      // if the answer was lost after the charge, the next balance check corrects this
      onPlayerUpdate(pendingPlayer.current ?? player);
    }
  }

  function closeOutcome() {
    setOutcome(null);
    setLanded(false);
    if (selected) showIdle(selected, count);
  }

  function toInventory() {
    setOutcome(null);
    onOpenInventory();
  }

  function upgradeWon(gift: ClaimedGift) {
    setOutcome(null);
    onUpgrade(gift);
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
  const amount = free ? 1 : count;
  const cost = selected.price * amount;

  return (
    <section
      className="fade-up px-4 pb-4 pt-1"
      style={{ ["--case-accent" as string]: selected.accent }}
    >
      <div className={`case-banner${amount > 1 ? " is-compact" : ""}`}>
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

      <div className={amount > 1 ? "case-reels" : undefined}>
        {reels.map((strip, reel) => (
          <div
            key={`${amount}-${reel}`}
            className={`case-roll${amount > 1 ? " is-reel" : ""}${busy ? " is-spinning" : ""}`}
            style={amount > 1 ? { height: REEL_H[amount] } : undefined}
            ref={(el) => {
              viewportRefs.current[reel] = el;
            }}
          >
            <div className="case-marker" aria-hidden />
            <div
              ref={(el) => {
                trackRefs.current[reel] = el;
              }}
              className={`case-track${animate ? " is-animating" : ""}${landed ? " is-landed" : ""}`}
              style={{
                transform:
                  amount === 1
                    ? `translate3d(${shifts[reel] ?? 0}px,0,0)`
                    : `translate3d(0,${shifts[reel] ?? 0}px,0)`,
                transitionDuration: animate ? `${spinMs(reel, amount)}ms` : "0ms",
              }}
              onTransitionEnd={(e) => {
                if (e.target === e.currentTarget && reel === amount - 1 && rolling.current) finishSpin();
              }}
            >
              {strip.map((tile, i) => (
                <PrizeTile key={tile.key} tile={tile} price={selected.price} landed={landed && i === WIN_INDEX} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {free ? null : (
        <div className="case-count" role="radiogroup" aria-label="Сколько кейсов открыть">
          {CASE_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={count === n}
              disabled={busy}
              onClick={() => chooseCount(n)}
            >
              ×{n}
            </button>
          ))}
        </div>
      )}

      {busy ? (
        <button type="button" className="case-skip" disabled={skipped} onClick={skip}>
          Пропустить
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M4 5l8 7-8 7zM13 5l8 7-8 7z" />
          </svg>
        </button>
      ) : (
        <button
          type="button"
          className="case-open"
          disabled={free && freeLeft > 0}
          onClick={() => void openCase()}
        >
          {free ? (
            freeLeft ? `Следующий через ${clock(freeLeft)}` : "Открыть бесплатно"
          ) : (
            <>
              Открыть{amount > 1 ? ` ${amount}` : ""} за <TonIcon size={18} /> {formatTon(cost)} TON
            </>
          )}
        </button>
      )}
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

      {outcome ? (
        <CaseResult
          won={outcome.won}
          price={outcome.price}
          onClose={() => {
            onStatus("");
            closeOutcome();
          }}
          onInventory={toInventory}
          onUpgrade={upgradeWon}
        />
      ) : null}
    </section>
  );
}

function PrizeRow({ prize, price }: { prize: CasePrize; price: number }) {
  return (
    <li className={`case-prize is-${caseRarity(prize.value, price)}`}>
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
