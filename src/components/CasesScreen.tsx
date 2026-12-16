"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TonIcon } from "@/components/TonIcon";
import { saveClaimedGift, type ClaimedGift } from "@/lib/claimedGifts";
import type { CaseDef, CasePrize } from "@/lib/cases";
import { formatTon } from "@/lib/upgradeOdds";
import {
  GIFT_COLLECTIONS,
  giftImageUrl,
  sharpenGiftUrl,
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
  imageUrl?: string;
};

const TILE_W = 92;
const TILE_GAP = 8;
const STEP = TILE_W + TILE_GAP;
const WIN_INDEX = 34;
const STRIP_LEN = 44;
const SPIN_MS = 5200;

function pickPrize(prizes: CasePrize[]): CasePrize {
  let r = Math.random();
  for (const p of prizes) {
    r -= p.chance;
    if (r <= 0) return p;
  }
  return prizes[prizes.length - 1]!;
}

function tileForPrize(p: CasePrize, price: number, key: string): Tile {
  let imageUrl: string | undefined;
  if (p.kind === "gift" && p.slug) {
    const c = GIFT_COLLECTIONS.find((x) => x.slug === p.slug);
    const maxId = Math.min(c?.maxId ?? 400, 400);
    imageUrl = giftImageUrl(
      p.slug,
      1 + Math.floor(Math.random() * maxId),
      "medium",
    );
  }
  return {
    key,
    kind: p.kind,
    value: p.value,
    profit: p.value > price,
    imageUrl,
  };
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
        imageUrl: winner.gift?.imageUrl
          ? sharpenGiftUrl(winner.gift.imageUrl, "medium")
          : undefined,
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
  return `${v.toFixed(2)}%`;
}

function CaseArt({ slug, className }: { slug: string; className?: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) {
    return (
      <span className={className} aria-hidden>
        🎁
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={giftImageUrl(slug, 12, "large")}
      alt=""
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setOk(false)}
    />
  );
}

function PrizeTile({ tile }: { tile: Tile }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={`case-tile${tile.profit ? " is-profit" : " is-loss"}`}>
      {tile.kind === "gift" && tile.imageUrl && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={tile.imageUrl}
          alt=""
          className="case-tile-img"
          width={64}
          height={64}
          onError={() => setBroken(true)}
        />
      ) : (
        <span className="case-tile-ton">
          <TonIcon size={34} />
        </span>
      )}
      <span className="case-tile-val">{formatTon(tile.value)}</span>
    </div>
  );
}

export function CasesScreen({
  player,
  onPlayerUpdate,
  onOpenInventory,
  onOpenWallet,
  onUpgrade,
  onStatus,
}: {
  player: SessionPlayer;
  onPlayerUpdate: (p: SessionPlayer) => void;
  onOpenInventory: () => void;
  onOpenWallet: () => void;
  onUpgrade: (gift: ClaimedGift) => void;
  onStatus: (text: string) => void;
}) {
  const [cases, setCases] = useState<ApiCase[]>([]);
  const [loadError, setLoadError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [strip, setStrip] = useState<Tile[]>([]);
  const [shift, setShift] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);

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
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.cases) {
          setLoadError("Не удалось загрузить кейсы");
          return;
        }
        setCases(data.cases);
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
      if (pendingPlayer.current) {
        onPlayerUpdateRef.current(pendingPlayer.current);
        pendingPlayer.current = null;
      }
    };
  }, []);

  const showIdleStrip = useCallback((c: ApiCase) => {
    setAnimate(false);
    setShift(0);
    setStrip(buildStrip(c, null));
  }, []);

  function selectCase(c: ApiCase) {
    if (busy) return;
    setSelectedId(c.id);
    setError("");
    setOutcome(null);
    showIdleStrip(c);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  function backToList() {
    if (busy) return;
    setSelectedId(null);
    setOutcome(null);
    setError("");
  }

  function finishSpin() {
    if (finishTimer.current) {
      window.clearTimeout(finishTimer.current);
      finishTimer.current = null;
    }
    if (pendingPlayer.current) {
      onPlayerUpdateRef.current(pendingPlayer.current);
      pendingPlayer.current = null;
    }
    if (pendingOutcome.current) {
      setOutcome(pendingOutcome.current);
      pendingOutcome.current = null;
    }
    setBusy(false);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
  }

  async function openCase() {
    if (!selected || busy) return;
    if (player.wallet.ton < selected.price) {
      setError(`Не хватает TON — нужно ${formatTon(selected.price)}`);
      return;
    }
    setError("");
    setOutcome(null);
    setBusy(true);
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
      };
      if (!res.ok || !data.prize || !data.player) {
        setError(
          data.error === "insufficient_balance"
            ? "Не хватает TON на балансе"
            : data.error === "rate_limited"
              ? "Слишком часто — подождите секунду"
              : "Не удалось открыть кейс",
        );
        setBusy(false);
        return;
      }

      let claimed: ClaimedGift | null = null;
      if (data.prize.kind === "gift" && data.prize.gift) {
        const g = data.prize.gift;
        claimed = {
          id: `case_${Date.now()}_${g.nftId}`,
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

      pendingPlayer.current = data.player;
      pendingOutcome.current = {
        prize: data.prize,
        price: selected.price,
        claimed,
      };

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
            {cases.map((c) => (
              <button
                key={c.id}
                type="button"
                className="case-card"
                style={{ ["--case-accent" as string]: c.accent }}
                onClick={() => selectCase(c)}
              >
                <CaseArt slug={c.coverSlug} className="case-card-art" />
                <span className="case-card-name">{c.name}</span>
                <span className="case-card-price">
                  <TonIcon size={16} /> {formatTon(c.price)} TON
                </span>
                <span className="case-card-meta">плюс {pct(c.winChance)}</span>
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }

  const plus = selected.prizes.filter((p) => p.value > selected.price);
  const minus = selected.prizes.filter((p) => p.value <= selected.price);

  return (
    <section
      className="fade-up px-4 pb-4 pt-1"
      style={{ ["--case-accent" as string]: selected.accent }}
    >
      <div className="case-head">
        <button
          type="button"
          className="case-back"
          onClick={backToList}
          disabled={busy}
        >
          ← Кейсы
        </button>
        <div className="case-head-title">
          <h2 className="section-title" style={{ margin: 0 }}>
            {selected.name}
          </h2>
          <span className="case-head-price">
            <TonIcon size={16} /> {formatTon(selected.price)} TON
          </span>
        </div>
      </div>
      <p className="mb-3 text-xs text-[var(--muted)]">{selected.tagline}</p>

      <div className="case-roll" ref={viewportRef}>
        <div className="case-marker" aria-hidden />
        <div
          className={`case-track${animate ? " is-animating" : ""}`}
          style={{
            transform: `translate3d(${shift}px,0,0)`,
            transitionDuration: animate ? `${SPIN_MS}ms` : "0ms",
          }}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && busy) finishSpin();
          }}
        >
          {strip.map((tile) => (
            <PrizeTile key={tile.key} tile={tile} />
          ))}
        </div>
      </div>

      <button
        type="button"
        className="btn btn-purple mt-4 w-full py-3.5 text-base"
        disabled={busy}
        onClick={() => void openCase()}
      >
        {busy ? "Открываем…" : `Открыть за ${formatTon(selected.price)} TON`}
      </button>
      <p className="mt-2 text-center text-xs text-[var(--muted)]">
        Баланс: {formatTon(player.wallet.ton)} TON · возврат кейса ~
        {Math.round(selected.rtp * 100)}% · плюс {pct(selected.winChance)}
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

      <h3 className="case-sub">
        В плюс · выше {formatTon(selected.price)} TON
      </h3>
      <ul className="case-prizes">
        {plus.map((p) => (
          <PrizeRow key={p.id} prize={p} />
        ))}
      </ul>

      <h3 className="case-sub case-sub-loss">В минус · ниже цены</h3>
      <ul className="case-prizes">
        {minus.map((p) => (
          <PrizeRow key={p.id} prize={p} />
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
                  {outcome.prize.profit ? "Вы в плюсе" : "Не повезло"}
                </p>
                <h3 id="case-win-title" className="upgrade-win-title">
                  {outcome.prize.gift
                    ? outcome.prize.gift.name
                    : `${formatTon(outcome.prize.value)} TON`}
                </h3>
                <div className="upgrade-win-card">
                  {outcome.prize.gift ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={sharpenGiftUrl(outcome.prize.gift.imageUrl, "large")}
                      alt=""
                      className="upgrade-win-img"
                    />
                  ) : (
                    <span className="case-result-ton">
                      <TonIcon size={72} />
                    </span>
                  )}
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
                      {formatTon(outcome.prize.value)} TON ·{" "}
                      {outcome.prize.value - outcome.price >= 0 ? "+" : "−"}
                      {formatTon(
                        Math.abs(outcome.prize.value - outcome.price),
                      )}{" "}
                      к цене кейса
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
                    Ещё раз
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

function PrizeRow({ prize }: { prize: CasePrize }) {
  return (
    <li className="case-prize">
      <span className="case-prize-icon">
        {prize.kind === "gift" && prize.slug ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={giftImageUrl(prize.slug, 12, "medium")}
            alt=""
            width={36}
            height={36}
            loading="lazy"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
            }}
          />
        ) : (
          <TonIcon size={26} />
        )}
      </span>
      <span className="case-prize-name">
        {prize.kind === "gift" ? prize.name : "TON"}
        <small>{formatTon(prize.value)} TON</small>
      </span>
      <span className="case-prize-chance">{pct(prize.chance)}</span>
    </li>
  );
}
