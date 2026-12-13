// All sound is synthesised on the spot with WebAudio: soft steps, pickup
// chimes, a gate creak and a small victory figure. No audio files at all.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, seconds, type, gain, slideTo) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.07, 'triangle', 0.035, 90); },
  bump() { tone(90, 0.09, 'sine', 0.06, 60); },
  ember() { tone(880, 0.22, 'sine', 0.09); setTimeout(() => tone(1320, 0.3, 'sine', 0.07), 70); },
  gem() { tone(1560, 0.16, 'triangle', 0.07, 2090); },
  flask() { tone(520, 0.2, 'sine', 0.08, 780); },
  chalk() { tone(1900, 0.05, 'square', 0.02, 1500); },
  wisp() { tone(620, 0.35, 'sawtooth', 0.05, 180); },
  thorn() { tone(300, 0.12, 'square', 0.04, 190); },
  gate() { tone(196, 0.7, 'triangle', 0.1, 392); setTimeout(() => tone(587, 0.6, 'sine', 0.08), 180); },
  locked() { tone(220, 0.15, 'square', 0.045); setTimeout(() => tone(185, 0.2, 'square', 0.045), 110); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.09), i * 130));
  },
  dark() { tone(330, 0.9, 'sine', 0.09, 82); },
};
