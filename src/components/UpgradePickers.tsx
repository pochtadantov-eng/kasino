"use client";

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GiftStill } from "@/components/GiftLottie";
import { TonIcon } from "@/components/TonIcon";
import type { UpgradeTarget } from "@/components/UpgradeEpic";
import type { ClaimedGift } from "@/lib/claimedGifts";
import {
  formatTon,
  giftTonPrice,
  resolveUpgradeChance,
  UPGRADE_MAX_SOURCES,
  upgradeTargetAllowed,
} from "@/lib/upgradeOdds";

/** Colour of a card by how expensive the gift is. */
function priceTone(ton: number) {
  return ton >= 500 ? "gold" : ton >= 100 ? "pink" : ton >= 30 ? "violet" : "blue";
}

function Sheet({
  title,
  note,
  tools,
  onClose,
  children,
  footer,
}: {
  title: string;
  note: string;
  tools?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  // On the body: the page section is transformed, which would break "fixed".
  return createPortal(
    <div className="up-sheet-back" onClick={onClose}>
      <div className="up-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="up-grip" aria-hidden />
        <div className="up-head">
          <div>
            <h3>{title}</h3>
            <p>{note}</p>
          </div>
          <button type="button" className="up-x" aria-label="Закрыть" onClick={onClose}>
            ✕
          </button>
        </div>
        {tools}
        <div className="up-body">{children}</div>
        {footer}
      </div>
    </div>,
    document.body,
  );
}

function Card({
  gift,
  ton,
  selected,
  locked,
  onPick,
  corner,
  footer,
}: {
  gift: { slug: string; name: string; nftId: number; imageUrl: string };
  ton: number;
  selected: boolean;
  locked?: boolean;
  onPick: () => void;
  corner?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`up-card is-${priceTone(ton)}${selected ? " is-selected" : ""}${locked ? " is-locked" : ""}`}
      disabled={locked}
      onClick={onPick}
    >
      <span className="up-art">
        <GiftStill key={gift.imageUrl} slug={gift.slug} nftId={gift.nftId} imageUrl={gift.imageUrl} />
        {corner}
        {selected ? <i className="up-check">✓</i> : null}
      </span>
      <span className="up-name">{gift.name}</span>
      <span className="up-price">
        <TonIcon size={13} />
        {formatTon(ton)}
      </span>
      {footer}
    </button>
  );
}

export function SourcePicker({
  gifts,
  floors,
  selectedIds,
  onPick,
  onClose,
  onOpenInventory,
}: {
  gifts: ClaimedGift[];
  floors: Record<string, number>;
  selectedIds: string[];
  /** The chosen gifts, most expensive first. */
  onPick: (gifts: ClaimedGift[]) => void;
  onClose: () => void;
  onOpenInventory: () => void;
}) {
  const [chosen, setChosen] = useState(selectedIds);
  const priced = gifts
    .map((g) => ({ g, ton: giftTonPrice(g.slug, g.multiplier, floors) }))
    .sort((a, b) => b.ton - a.ton);
  const picked = priced.filter(({ g }) => chosen.includes(g.id));
  const total = picked.reduce((sum, item) => sum + item.ton, 0);

  function toggle(id: string) {
    setChosen((now) =>
      now.includes(id) ? now.filter((x) => x !== id) : now.length < UPGRADE_MAX_SOURCES ? [...now, id] : now,
    );
  }

  return (
    <Sheet
      title="Твои подарки"
      note={`Можно выбрать до ${UPGRADE_MAX_SOURCES}. Чем дороже, тем выше шанс`}
      onClose={onClose}
      footer={
        gifts.length ? (
          <div className="up-foot">
            <button
              type="button"
              className="up-done"
              disabled={!picked.length}
              onClick={() => onPick(picked.map((item) => item.g))}
            >
              {picked.length ? (
                <>
                  Поставить {picked.length} · <TonIcon size={16} /> {formatTon(total)}
                </>
              ) : (
                "Отметьте подарки"
              )}
            </button>
          </div>
        ) : null
      }
    >
      {gifts.length === 0 ? (
        <div className="up-empty">
          <p>Инвентарь пуст</p>
          <button type="button" className="btn btn-purple w-full py-2.5" onClick={onOpenInventory}>
            Открыть инвентарь
          </button>
        </div>
      ) : (
        <div className="up-grid">
          {priced.map(({ g, ton }) => (
            <Card
              key={g.id}
              gift={g}
              ton={ton}
              selected={chosen.includes(g.id)}
              onPick={() => toggle(g.id)}
              footer={<span className="up-sub">#{g.nftId} · {g.model}</span>}
            />
          ))}
        </div>
      )}
    </Sheet>
  );
}

export type SortOrder = "asc" | "desc";

const SORTS: { id: SortOrder; label: string }[] = [
  { id: "asc", label: "По возрастанию цены" },
  { id: "desc", label: "По убыванию цены" },
];

export function TargetPicker({
  pool,
  floors,
  sourceTon,
  selected,
  order,
  onOrder,
  onPick,
  onClose,
}: {
  pool: UpgradeTarget[];
  floors: Record<string, number>;
  sourceTon: number;
  selected: string | null;
  order: SortOrder;
  onOrder: (order: SortOrder) => void;
  onPick: (target: UpgradeTarget) => void;
  onClose: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const sign = order === "asc" ? 1 : -1;
  const items = pool
    .map((t) => {
      const ton = giftTonPrice(t.slug, t.multiplier, floors);
      return { t, ton, allowed: upgradeTargetAllowed(sourceTon, ton) };
    })
    // cheaper than the stake is not an upgrade
    .filter((item) => item.ton > sourceTon * 1.02)
    // out-of-reach gifts stay at the end in either order
    .sort((a, b) => Number(b.allowed) - Number(a.allowed) || sign * (a.ton - b.ton));

  return (
    <Sheet
      title="Что хочешь выбить"
      note="Чем дороже подарок, тем меньше шанс"
      onClose={onClose}
      tools={
        <div className="up-sort">
          <button type="button" className="up-sort-btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <span aria-hidden>{order === "asc" ? "↑" : "↓"}</span>
            {order === "asc" ? "Сначала дешёвые" : "Сначала дорогие"}
            <span aria-hidden>▾</span>
          </button>
          {menu ? (
            <div className="up-menu" role="menu">
              {SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={order === s.id}
                  onClick={() => {
                    onOrder(s.id);
                    setMenu(false);
                  }}
                >
                  {s.label}
                  {order === s.id ? <span>✓</span> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      }
    >
      {items.length === 0 ? (
        <div className="up-empty">
          <p>Дороже этого подарка целей нет</p>
        </div>
      ) : (
        // a new key scrolls the list back to the top after re-sorting
        <div className="up-grid" key={order}>
          {items.map(({ t, ton, allowed }) => {
            const chance = allowed ? resolveUpgradeChance({ sourceTon, targetTon: ton, preset: null }).chance : 0;
            const mult = ton / sourceTon;
            return (
              <Card
                key={t.slug}
                gift={t}
                ton={ton}
                selected={t.slug === selected}
                locked={!allowed}
                onPick={() => onPick(t)}
                corner={<em className="up-mult">×{mult < 10 ? mult.toFixed(1) : Math.round(mult)}</em>}
                footer={
                  allowed ? (
                    <span className={`up-odds ${chance >= 50 ? "is-high" : chance >= 20 ? "is-mid" : "is-low"}`}>
                      <i style={{ width: `${chance}%` }} />
                      <b>шанс {chance}%</b>
                    </span>
                  ) : (
                    <span className="up-sub">нужна ставка дороже</span>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
