/**
 * Shared live gift rail — one continuous feed for the whole session.
 * Keeps advancing even when Home/Hub is unmounted (inventory, etc.).
 */

import {
  createReadyLiveWin,
  seedLiveWins,
  type LiveWin,
} from "@/lib/telegramGifts";

const MAX_ITEMS = 16;
const STEP_PX = 68;

export type LiveFeedSnapshot = {
  wins: LiveWin[];
  shift: number;
  animate: boolean;
};

type Listener = () => void;

let wins: LiveWin[] = seedLiveWins(8);
let shift = 0;
let animate = false;
let busy = false;
let started = false;
let timer: ReturnType<typeof setTimeout> | null = null;
/** The next gift, loading while the current pause runs. */
let upcoming: Promise<LiveWin> | null = null;
let snapshot: LiveFeedSnapshot = { wins, shift, animate };
const listeners = new Set<Listener>();

function refreshSnapshot() {
  snapshot = { wins, shift, animate };
}

function emit() {
  refreshSnapshot();
  for (const l of listeners) l();
}

function schedule(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void pushOne(), ms);
}

async function pushOne() {
  if (typeof window === "undefined") return;
  if (busy) {
    schedule(100);
    return;
  }

  const win = await (upcoming ?? createReadyLiveWin());
  upcoming = null;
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
  }, 220);

  // A new gift every 5–9 seconds.
  upcoming = createReadyLiveWin();
  schedule(5000 + Math.random() * 4000);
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
  schedule(300);
}

export function subscribeLiveFeed(listener: Listener): () => void {
  listeners.add(listener);
  ensureLiveFeedRunning();
  return () => {
    listeners.delete(listener);
  };
}
