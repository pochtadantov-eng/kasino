/** Case-roll sounds, synthesised with Web Audio so there are no audio files. */

const MUTE_KEY = "caseMuted";
let ctx: AudioContext | null = null;

export function isCaseSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setCaseSoundMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // private mode: the choice lasts for this screen only
  }
}

/** Must run inside a tap: mobile browsers keep audio suspended otherwise. */
export function unlockCaseSound() {
  if (typeof window === "undefined" || !window.AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}

function note(freq: number, at: number, length: number, volume: number, type: OscillatorType) {
  if (!ctx || ctx.state !== "running") return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length);
}

/** One item passing the marker. */
export function playCaseTick() {
  note(1500 + Math.random() * 120, 0, 0.035, 0.09, "square");
  note(420, 0, 0.05, 0.12, "triangle");
}

export function playCaseResult(profit: boolean) {
  const notes = profit ? [523, 659, 784, 1047, 1319] : [392, 311, 262];
  notes.forEach((freq, i) => note(freq, i * (profit ? 0.085 : 0.14), profit ? 0.4 : 0.3, 0.16, "triangle"));
}
