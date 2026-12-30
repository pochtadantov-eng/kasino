/**
 * The last answer of each screen's GET request, so a tab opens with it at once
 * and refreshes behind. Memory only: a fresh start of the app begins empty.
 */

type Entry = { data: unknown; at: number };

const answers = new Map<string, Entry>();
const running = new Map<string, Promise<{ ok: boolean; data: unknown }>>();

/** What this address answered last, and when (ms since the epoch). */
export function lastAnswer<T>(url: string): { data: T; at: number } | null {
  return (answers.get(url) as { data: T; at: number } | undefined) ?? null;
}

export function rememberAnswer(url: string, data: unknown) {
  answers.set(url, { data, at: Date.now() });
}

export function forgetAnswer(url: string) {
  answers.delete(url);
  running.delete(url);
}

/** A fresh GET; a second call while the first is on its way shares it. */
export function loadScreen<T>(url: string): Promise<{ ok: boolean; data: T }> {
  let run = running.get(url);
  if (!run) {
    const request: Promise<{ ok: boolean; data: unknown }> = fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const data: unknown = await res.json();
        // an answer that was forgotten while on its way is out of date
        if (res.ok && running.get(url) === request) rememberAnswer(url, data);
        return { ok: res.ok, data };
      })
      .finally(() => {
        if (running.get(url) === request) running.delete(url);
      });
    running.set(url, request);
    run = request;
  }
  return run as Promise<{ ok: boolean; data: T }>;
}

/** Asked for right after login, so the tabs are filled before they are opened. */
export function prefetchScreens() {
  for (const url of ["/api/rating", "/api/referral", "/api/cases"]) {
    void loadScreen(url).catch(() => undefined);
  }
}
