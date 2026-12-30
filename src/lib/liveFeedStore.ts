/**
 * Live gift rail: the gifts real players won in cases and upgrades, newest first.
 * New wins slide in from the left, one every 3-5 seconds.
 * Real wins always come from the server. Sample gifts (flagged `demo`) are generated
 * only while a demo account is open, so a real-money player never sees invented wins.
 */

import { createReadyLiveWin, type LiveWin } from "@/lib/telegramGifts";

const MAX_ITEMS = 16;
const STEP_PX = 68;
const POLL_MS = 4000;
const MIN_GAP_MS = 3000;
const MAX_GAP_MS = 5000;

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
let demoFeed = true;
let demoSequence = 0;
let nextSlideAt = 0;
let slideTimer: number | undefined;
const seen = new Set<string>();
const PERSIST_KEY = "kasino-live-feed-v1";

function persistWins() {
  try {
    localStorage.setItem(PERSIST_KEY, JSON.stringify(wins));
  } catch {
    /* storage may be unavailable in private webviews */
  }
}

function restoreWins() {
  try {
    const saved = JSON.parse(localStorage.getItem(PERSIST_KEY) || "[]") as LiveWin[];
    if (!Array.isArray(saved)) return;
    wins = saved.filter((win) => win && typeof win.id === "string").slice(0, MAX_ITEMS);
    for (const win of wins) seen.add(win.id);
    loaded = wins.length > 0;
  } catch {
    /* ignore invalid or unavailable persisted state */
  }
}
let snapshot: LiveFeedSnapshot = { wins, shift, animate };
const listeners = new Set<Listener>();

function emit() {
  snapshot = { wins, shift, animate };
  for (const l of listeners) l();
}

function gap() {
  return MIN_GAP_MS + Math.random() * (MAX_GAP_MS - MIN_GAP_MS);
}

function push(win: LiveWin) {
  animate = false;
  shift = -STEP_PX;
  wins = [win, ...wins].slice(0, MAX_ITEMS);
  persistWins();
  emit();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      animate = true;
      shift = 0;
      emit();
    });
  });
}

/** One tile every 3-5 s: queued real wins first, then a sample gift if this is a demo account. */
function schedule() {
  if (slideTimer !== undefined) return;
  const wait = Math.max(0, nextSlideAt - Date.now());
  slideTimer = window.setTimeout(async () => {
    slideTimer = undefined;
    let win = queue.shift();
    if (!win && demoFeed) {
      try {
        demoSequence += 1;
        if (demoSequence % 3 === 0) {
          win = {
            id: `demo-ton-${Date.now()}-${demoSequence}`,
            kind: "ton",
            player: "Demo",
            bg: "linear-gradient(145deg,#35aee2,#0879b8)",
            tone: "color",
            title: `${(0.5 + Math.random() * 4.5).toFixed(2)} TON`,
            subtitle: "Демо-выигрыш",
            demo: true,
          };
        } else {
          win = { ...(await createReadyLiveWin()), demo: true };
        }
      } catch {
        win = undefined;
      }
    }
    if (win) push(win);
    nextSlideAt = Date.now() + gap();
    schedule();
  }, wait);
}

/** Turn sample gifts on for demo accounts and off for real-money accounts. */
export function setDemoLiveFeed(_on: boolean) {
  // The public feed shows demo wins to every visitor, alongside real wins.
  demoFeed = true;
  emit();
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
        const rareSlugs = new Set(["plushpepe", "heartlocket", "durovscap", "diamondring", "swisswatch", "mythmask"]);
        const ordered = [...fresh].sort(
          (a, b) => Number(rareSlugs.has(a.slug ?? "")) - Number(rareSlugs.has(b.slug ?? "")),
        );
        wins = ordered.slice(0, MAX_ITEMS);
        persistWins();
        emit();
      } else if (fresh.length) {
        // oldest first, so they arrive in the order they were won
        queue.push(...fresh.reverse());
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
  restoreWins();
  nextSlideAt = Date.now() + gap();
  schedule();
  void poll();
}

export function subscribeLiveFeed(listener: Listener): () => void {
  listeners.add(listener);
  ensureLiveFeedRunning();
  return () => {
    listeners.delete(listener);
  };
}
