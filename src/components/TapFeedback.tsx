"use client";

import { useEffect } from "react";
import { isCaseSoundMuted, playTap, unlockCaseSound } from "@/lib/caseSound";

const BUTTONS = 'button, a[href], [role="button"], input[type="checkbox"], input[type="radio"]';

/**
 * A quiet click and a light vibration for every button in the app. Listens for
 * "click", not touch start, so scrolling across a button stays silent.
 */
export function TapFeedback() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!event.isTrusted) return;
      if (!event.composedPath().some((el) => el instanceof Element && el.matches(BUTTONS))) return;
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
      if (isCaseSoundMuted()) return;
      unlockCaseSound();
      playTap();
    };
    // capture: a handler that stops the event must not silence its button
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
