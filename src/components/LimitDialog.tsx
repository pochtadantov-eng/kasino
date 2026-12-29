"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

/** Shown when the typed amount is over the method's limit: take the maximum or retype. */
export function LimitDialog({
  max,
  onAccept,
  onDecline,
}: {
  /** The limit with its unit, for example "10 000 ★". */
  max: string;
  onAccept: () => void;
  onDecline: () => void;
}) {
  // Close the phone keyboard, which would cover the buttons.
  useEffect(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  }, []);

  // On the body: a transformed ancestor would pin "fixed" to the page section.
  return createPortal(
    <div className="wl-limit" onClick={onDecline}>
      <div
        className="wl-limit-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="wl-limit-title"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="wl-limit-icon" aria-hidden>
          !
        </span>
        <b id="wl-limit-title">Вы превысили максимальный лимит пополнения</b>
        <p>
          Максимум для этого способа оплаты — {max}. Выбрать максимальную сумму?
        </p>
        <button type="button" className="wl-limit-yes" onClick={onAccept}>
          Да, выбрать {max}
        </button>
        <button type="button" className="wl-limit-no" onClick={onDecline}>
          Нет, ввести другую
        </button>
      </div>
    </div>,
    document.body,
  );
}
