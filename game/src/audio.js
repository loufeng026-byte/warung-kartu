// WebAudio synth: every sound is generated, no audio files. A tiny warung
// soundscape — card flicks, plate clinks, sambal sizzles and win/lose jingles.
let ctx = null, muted = false;
export const setMuted = (m) => { muted = m; };
export const isMuted = () => muted;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (muted) return; const a = ac(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.08, freq = 1800, delay = 0) {
  if (muted) return; const a = ac(); if (!a) return;
  const t = a.currentTime + delay, len = Math.max(1, (a.sampleRate * dur) | 0);
  const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}
export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.06),
  draw: () => noise(0.12, 0.05, 2600),
  play: () => { noise(0.1, 0.09, 1400); tone(330, 0.12, 'triangle', 0.08, 120); },
  spell: () => { tone(880, 0.25, 'sine', 0.09, 440); tone(1320, 0.3, 'sine', 0.06, 0, 0.08); },
  attack: () => { noise(0.15, 0.12, 700); tone(160, 0.18, 'square', 0.07, -70); },
  hurt: () => tone(220, 0.2, 'sawtooth', 0.08, -110),
  heal: () => { tone(523, 0.2, 'sine', 0.08); tone(784, 0.3, 'sine', 0.08, 0, 0.1); },
  combo: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, 0, i * 0.07)),
  turn: () => tone(440, 0.1, 'triangle', 0.06, 110),
  error: () => tone(140, 0.18, 'square', 0.06),
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.11, 0, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, 0, i * 0.18)),
  feat: () => { tone(1046, 0.2, 'sine', 0.09); tone(1568, 0.35, 'sine', 0.08, 0, 0.1); },
};
