/* eslint-disable @next/next/no-img-element */

import type { ReactNode } from "react";
import { ClosedMark } from "@/components/ClosedMark";
import { Backdrop, CasesScene, MinesScene, Still, UpgradeScene } from "@/components/HubPreviews";
import { CLOSED } from "@/lib/closedGames";

/** The mines demo reports a blast; a card this small has nothing to do with it. */
const ignore = () => {};

/** A small copy of a Play Hub tile: the same colours, pattern and moving scene. */
function MiniTile({
  className,
  symbol,
  title,
  closed = false,
  children,
}: {
  className: string;
  symbol: Parameters<typeof Backdrop>[0]["symbol"];
  title: string;
  closed?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`hub-card ${className}${closed ? " is-closed" : ""}`} aria-hidden>
      <Backdrop symbol={symbol} />
      <span className="hub-scene">
        <Still.Provider value={closed}>{children}</Still.Provider>
      </span>
      <b>{title}</b>
      {closed ? <ClosedMark compact /> : null}
    </span>
  );
}

export function PlayHubPlate({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="preview-card banner hub" onClick={onOpen}>
      <span className="banner-badge is-new">
        <img src="/art/gem.png" alt="" />
        NEW
      </span>
      <span className="banner-title">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M7 6h10a6 6 0 0 1 6 6c0 4-1 7-3 7s-3-3-5-3H9c-2 0-3 3-5 3s-3-3-3-7a6 6 0 0 1 6-6Zm0 3v2H5v2h2v2h2v-2h2v-2H9V9H7Zm9 1a1.3 1.3 0 1 0 0 .1V10Zm3 3a1.3 1.3 0 1 0 0 .1V13Z" />
        </svg>
        PLAY HUB
      </span>

      <MiniTile className="hub-up" symbol="up" title="Улучшение">
        <UpgradeScene />
      </MiniTile>
      <MiniTile className="hub-cases" symbol="gift" title="Cases">
        <CasesScene />
      </MiniTile>
      <MiniTile className="hub-mines" symbol="gem" title="Mines" closed={CLOSED.dice}>
        <MinesScene onCrack={ignore} />
      </MiniTile>
    </button>
  );
}
