/** Game sounds on Web Audio: effects are synthesised, the spin music is a file. */

let ctx: AudioContext | null = null;

/** Must run inside a tap: mobile browsers keep audio suspended otherwise. */
export function unlockCaseSound() {
  if (typeof window === "undefined" || !window.AudioContext) return;
  ctx ??= new AudioContext();
  // iOS also has "interrupted", after a call or another app's sound
  if (ctx.state !== "running") void ctx.resume();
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
  return osc;
}

/** A soft, short "tik" under a button press. */
export function playTap() {
  note(660, 0, 0.05, 0.05, "sine");
  note(990, 0, 0.03, 0.02, "sine");
}

/** One item passing the marker, `at` seconds from now. */
export function playCaseTick(at = 0) {
  return [
    note(1500 + Math.random() * 120, at, 0.035, 0.09, "square"),
    note(420, at, 0.05, 0.12, "triangle"),
  ];
}

export type Bezier = readonly [x1: number, y1: number, x2: number, y2: number];

/**
 * Seconds at which a turn eased by a CSS cubic-bezier passes each `step` degrees.
 * Ticks closer than `minGap` are dropped, or the fast start would be a buzz.
 */
export function spinTickTimes(degrees: number, seconds: number, ease: Bezier, step = 24, minGap = 0.055) {
  const [x1, y1, x2, y2] = ease;
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  const times: number[] = [];
  for (let turned = step; turned <= degrees; turned += step) {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (at(y1, y2, mid) < turned / degrees) low = mid;
      else high = mid;
    }
    const time = at(x1, x2, low) * seconds;
    if (!times.length || time - times[times.length - 1]! >= minGap) times.push(time);
  }
  return times;
}

/** The wheel's clicks, slowing down with it. Returns a way to cut them off. */
export function playWheelSpin(degrees: number, seconds: number, ease: Bezier) {
  const clicks = spinTickTimes(degrees, seconds, ease).flatMap((at) => playCaseTick(at));
  return () => clicks.forEach((osc) => osc?.stop());
}

const MUSIC_URL = "/audio/fanfare-circus.mp3";
const MUSIC_VOLUME = 0.25;
/** Defeat sounds play at a quarter of their former loudness. */
const LOSS_VOLUME = 0.25;
/** The file has half a second of silence before the tune and three seconds after it. */
const MUSIC_START = 0.52;
const MUSIC_END = 66.2;
let music: Promise<AudioBuffer | null> | null = null;

/** Fetches and decodes the track once; a failed try is repeated next time. */
function loadMusic() {
  music ??= (async () => {
    try {
      const res = await fetch(MUSIC_URL);
      if (res.ok) return await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await res.arrayBuffer());
    } catch {
      // no music this time
    }
    music = null;
    return null;
  })();
  return music;
}

/**
 * Plays the track round and round until the returned function is called. Goes
 * through a gain node because iPhones ignore the volume of an <audio> element.
 */
export function loopMusic() {
  if (!window.OfflineAudioContext) return () => {};
  let buffer: AudioBuffer | null = null;
  let source: AudioBufferSourceNode | null = null;
  let stopped = false;
  const start = () => {
    if (stopped || source || !ctx || !buffer) return;
    const gain = ctx.createGain();
    gain.gain.value = MUSIC_VOLUME;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = MUSIC_START;
    source.loopEnd = MUSIC_END;
    source.connect(gain).connect(ctx.destination);
    source.start(0, MUSIC_START);
  };
  // until the first tap the browser keeps everything silent
  const wake = () => {
    unlockCaseSound();
    start();
  };
  const hide = () => {
    if (document.hidden) void ctx?.suspend();
    else wake();
  };
  window.addEventListener("pointerdown", wake, true);
  document.addEventListener("visibilitychange", hide);
  unlockCaseSound();
  void loadMusic().then((loaded) => {
    buffer = loaded;
    start();
  });
  return () => {
    stopped = true;
    window.removeEventListener("pointerdown", wake, true);
    document.removeEventListener("visibilitychange", hide);
    source?.stop();
  };
}

export function playCaseResult(profit: boolean) {
  const notes = profit ? [523, 659, 784, 1047, 1319] : [392, 311, 262];
  const volume = profit ? 0.16 : 0.16 * LOSS_VOLUME;
  notes.forEach((freq, i) => note(freq, i * (profit ? 0.085 : 0.14), profit ? 0.4 : 0.3, volume, "triangle"));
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

/** One "уа" of a muted trombone: the tone filter opens and closes over the note. */
function wah(freq: number, at: number, length: number, volume: number, wobble = false) {
  if (!ctx || ctx.state !== "running") return;
  const start = ctx.currentTime + at;
  const end = start + length;
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  filter.type = "lowpass";
  filter.Q.value = 7;
  filter.frequency.setValueAtTime(300, start);
  filter.frequency.exponentialRampToValueAtTime(1500, start + Math.min(0.16, length / 2));
  filter.frequency.exponentialRampToValueAtTime(380, end);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.05);
  gain.gain.setValueAtTime(volume, start + length * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  filter.connect(gain).connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(freq * 0.96, start);
  osc.frequency.linearRampToValueAtTime(freq, start + 0.07);
  osc.connect(filter);
  if (wobble) {
    // the long last note sags and trembles
    osc.frequency.setValueAtTime(freq, start + length * 0.35);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.9, end);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.value = freq * 0.022;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start + 0.2);
    lfo.stop(end);
  }
  osc.start(start);
  osc.stop(end);
}

/** Defeat "уа уа уааааа". */
export function playLoseTrombone() {
  wah(293.7, 0, 0.34, 0.16 * LOSS_VOLUME);
  wah(277.2, 0.38, 0.34, 0.16 * LOSS_VOLUME);
  wah(261.6, 0.76, 1.25, 0.17 * LOSS_VOLUME, true);
}
