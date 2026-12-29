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

/** A short burst of hiss, the drawer of a cash register. */
function hiss(at: number, length: number, volume: number) {
  if (!ctx || ctx.state !== "running") return;
  const frames = Math.ceil(ctx.sampleRate * length);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = "highpass";
  filter.frequency.value = 4500;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(ctx.currentTime + at);
}

/** A held brass-like tone: quick attack, sustain, short release. */
function horn(freq: number, at: number, length: number, volume: number) {
  if (!ctx || ctx.state !== "running") return;
  const start = ctx.currentTime + at;
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(900, start);
  filter.frequency.linearRampToValueAtTime(3200, start + 0.07);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.035);
  gain.gain.setValueAtTime(volume, start + length * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  filter.connect(gain).connect(ctx.destination);
  for (const detune of [-5, 5]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    osc.detune.value = detune;
    osc.connect(filter);
    osc.start(start);
    osc.stop(start + length);
  }
}

/** The money "дзинь" of a top-up. */
export function playCoinDing() {
  hiss(0, 0.07, 0.3);
  note(2093, 0.06, 0.7, 0.2, "sine");
  note(2637, 0.06, 0.55, 0.13, "sine");
  note(4186, 0.06, 0.25, 0.06, "sine");
  note(3136, 0.15, 0.55, 0.11, "sine");
}

/** Victory "ту-туууу". */
export function playWinFanfare() {
  for (const freq of [392, 494]) horn(freq, 0, 0.17, 0.07);
  for (const freq of [523, 659, 784]) horn(freq, 0.22, 1.05, 0.055);
}
