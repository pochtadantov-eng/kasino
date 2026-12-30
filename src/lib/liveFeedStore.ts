/**
 * Live gift rail: the gifts real players won in cases and upgrades, newest first.
 * New wins slide in from the left; nothing is generated on the device.
 */

import type { LiveWin } from "@/lib/telegramGifts";

const MAX_ITEMS = 16;
const STEP_PX = 68;
const POLL_MS = 8000;

export type LiveFeedSnapshot = {
  wins: LiveWin[];
  shift: number;
  animate: boolean;
};

type Listener = () => void;

let wins: LiveWin[] = [];
let shift = 0;
let animate = false;
let busy = false;
let started = false;
let loaded = false;
let queue: LiveWin[] = [];
const seen = new Set<string>();
let snapshot: LiveFeedSnapshot = { wins, shift, animate };
const listeners = new Set<Listener>();

function emit() {
  snapshot = { wins, shift, animate };
  for (const l of listeners) l();
}

function slideIn() {
  if (busy) return;
  const win = queue.shift();
  if (!win) return;
  busy = true;
  animate = false;
  shift = -STEP_PX;
  wins = [win, ...wins].slice(0, MAX_ITEMS);
  emit();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      animate = true;
      shift = 0;
      emit();
    });
  });
  window.setTimeout(() => {
    busy = false;
    slideIn();
  }, 700);
}

async function poll() {
  try {
    const res = await fetch("/api/live-wins");
    if (res.ok) {
      const data = (await res.json()) as { wins?: LiveWin[] };
      const fresh = (data.wins ?? []).filter((w) => !seen.has(w.id));
      for (const w of fresh) seen.add(w.id);
      if (!loaded) {
        // first load fills the rail in place, newest first
        loaded = true;
        wins = fresh.slice(0, MAX_ITEMS);
        emit();
      } else if (fresh.length) {
        // oldest first, so they arrive in the order they were won
        queue.push(...fresh.reverse());
        slideIn();
      }
    }
  } catch {
    /* try again on the next tick */
  }
  window.setTimeout(() => void poll(), POLL_MS);
}

export function getLiveFeedSnapshot(): LiveFeedSnapshot {
  return snapshot;
}

export function getLiveFeedStepPx() {
  return STEP_PX;
}

/** Start the feed once; safe to call many times. */
export function ensureLiveFeedRunning() {
  if (typeof window === "undefined" || started) return;
  started = true;
  void poll();
}

export function subscribeLiveFeed(listener: Listener): () => void {
  listeners.add(listener);
  ensureLiveFeedRunning();
  return () => {
    listeners.delete(listener);
  };
}
