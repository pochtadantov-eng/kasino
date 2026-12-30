/** Shared server feed. Refreshing or reopening always loads the current timeline. */
import { type LiveWin } from "@/lib/telegramGifts";

export type LiveFeedSnapshot = { wins: LiveWin[]; shift: number; animate: boolean };
let snapshot: LiveFeedSnapshot = { wins: [], shift: 0, animate: false };
const listeners = new Set<() => void>();
let started = false;
let polling = false;
let revision = 0;
function emit() { for (const listener of listeners) listener(); }
export function getLiveFeedSnapshot() { return snapshot; }
export function getLiveFeedStepPx() { return 68; }
// Kept for callers; the shared feed no longer depends on the viewer's account mode.
export function setDemoLiveFeed(on: boolean) { void on; }

async function poll() {
  if (polling) return;
  polling = true;
  try {
    const response = await fetch("/api/live-wins", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json() as { wins?: LiveWin[] };
    if (!Array.isArray(data.wins)) return;
    const wins = data.wins.slice(0, 16);
    if (wins.map(w => w.id).join() === snapshot.wins.map(w => w.id).join()) return;
    const slide = snapshot.wins.length > 0 && wins[1]?.id === snapshot.wins[0]?.id;
    const current = ++revision;
    snapshot = { wins, shift: slide ? -68 : 0, animate: false };
    emit();
    if (slide) requestAnimationFrame(() => requestAnimationFrame(() => {
      if (current !== revision) return;
      snapshot = { wins, shift: 0, animate: true };
      emit();
    }));
  } catch {
    // Keep the last server snapshot while offline.
  } finally { polling = false; }
}
export function ensureLiveFeedRunning() {
  if (typeof window === "undefined" || started) return;
  started = true;
  void poll();
  window.setInterval(() => { if (!document.hidden) void poll(); }, 2000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void poll(); });
  window.addEventListener("pageshow", () => void poll());
  window.addEventListener("online", () => void poll());
}
export function subscribeLiveFeed(listener: () => void) {
  listeners.add(listener);
  ensureLiveFeedRunning();
  return () => { listeners.delete(listener); };
}
