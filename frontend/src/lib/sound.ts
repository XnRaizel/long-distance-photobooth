/**
 * Sound effects synthesized with the Web Audio API: no audio files to host or load.
 * Browsers only allow audio after a user gesture; unlock() is called on the first tap/click.
 */
import { readPref } from './prefs';

export const MUTE_KEY = 'pb:muted';

/** Printer motion: [start, end] fractions of PRINT_MS while the strip moves. Matches @keyframes print in index.css. */
export const PRINT_MS = 5200;
const PRINT_MOVES: [number, number][] = [
  [0, 0.14],
  [0.2, 0.42],
  [0.48, 0.72],
  [0.78, 1],
];

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (readPref(MUTE_KEY, false)) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  return ctx;
}

function noiseBuffer(ac: AudioContext, seconds: number) {
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * seconds), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(ac: AudioContext, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

function click(ac: AudioContext, at: number, vol: number, freq: number) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, 0.08);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 0.9;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
  src.connect(bp).connect(gain).connect(ac.destination);
  src.start(at);
}

export const sound = {
  unlock() {
    audio();
  },

  /** Countdown beep; the last one is higher. */
  tick(last = false) {
    const ac = audio();
    if (!ac) return;
    tone(ac, last ? 1046 : 784, ac.currentTime, 0.16, 0.18);
  },

  /** Camera shutter: mirror slap + curtain click + a soft thump. */
  shutter() {
    const ac = audio();
    if (!ac) return;
    const t = ac.currentTime;
    click(ac, t, 0.9, 3200);
    click(ac, t + 0.065, 0.6, 1800);
    tone(ac, 140, t, 0.09, 0.25, 'triangle');
  },

  /** Photobooth printer: stop-and-go motor whirr synced to the slide-out animation, then a chime. */
  printer() {
    const ac = audio();
    if (!ac) return;
    const t0 = ac.currentTime + 0.02;
    const total = PRINT_MS / 1000;

    const motor = ac.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.value = 72;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const grind = ac.createBufferSource();
    grind.buffer = noiseBuffer(ac, 1);
    grind.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.2;
    const grindGain = ac.createGain();
    grindGain.gain.value = 0.35;
    // Gear chatter: wobble the volume ~22 times a second.
    const lfo = ac.createOscillator();
    lfo.frequency.value = 22;
    const lfoDepth = ac.createGain();
    lfoDepth.gain.value = 0.3;
    const master = ac.createGain();
    master.gain.value = 0.0001;

    motor.connect(lp).connect(master);
    grind.connect(bp).connect(grindGain).connect(master);
    lfo.connect(lfoDepth).connect(grindGain.gain);
    master.connect(ac.destination);

    for (const [a, b] of PRINT_MOVES) {
      const s = t0 + a * total;
      const e = t0 + b * total;
      master.gain.setValueAtTime(0.0001, s);
      master.gain.linearRampToValueAtTime(0.07, s + 0.06);
      master.gain.setValueAtTime(0.07, e - 0.06);
      master.gain.linearRampToValueAtTime(0.0001, e);
      click(ac, e, 0.25, 900); // clunk at each stop
    }
    [motor, grind, lfo].forEach((n) => {
      n.start(t0);
      n.stop(t0 + total + 0.1);
    });

    // Done chime
    tone(ac, 1318.5, t0 + total + 0.15, 0.9, 0.12);
    tone(ac, 1975.5, t0 + total + 0.3, 1.1, 0.09);
  },
};
