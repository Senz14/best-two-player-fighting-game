// audio.js — every sound in Cinder Clash is synthesized with WebAudio.
// No audio files are shipped; each effect is a short oscillator/noise burst.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, lowpass) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  jab() { noise(0.07, 0.25, 3000); tone(180, 0.06, 'square', 0.12, 90); },
  heavy() { noise(0.14, 0.4, 1800); tone(120, 0.14, 'sawtooth', 0.2, 50); },
  block() { tone(320, 0.08, 'square', 0.14, 240); noise(0.05, 0.12, 5000); },
  jump() { tone(280, 0.12, 'sine', 0.12, 560); },
  whiff() { noise(0.09, 0.1, 2500); },
  special() { tone(520, 0.25, 'sawtooth', 0.16, 120); noise(0.2, 0.2, 1200); },
  ko() { tone(90, 0.7, 'sawtooth', 0.3, 30); noise(0.5, 0.45, 900); },
  bell() { tone(880, 0.5, 'sine', 0.22, 870); tone(1320, 0.4, 'sine', 0.1, 1310); },
  round() { tone(660, 0.18, 'square', 0.18, 660); tone(990, 0.3, 'square', 0.18, 990); },
  select() { tone(440, 0.08, 'square', 0.14, 660); },
};
