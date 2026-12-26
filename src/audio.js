import { S } from "./state.js";

let ac;

// Um só canal de áudio para os efeitos e a música
export function audioContext() {
  ac = ac || new (window.AudioContext || window.webkitAudioContext)();
  return ac;
}

export function beep(f, d = 0.05) {
  if (!S.sound) return;
  try {
    audioContext().resume();
    const o = ac.createOscillator(),
      g = ac.createGain(),
      t = ac.currentTime;
    o.type = "square";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + d);
  } catch (e) {}
}

// Explosão: um estouro de ruído que vai ficando abafado e um grave que despenca
export function boom() {
  if (!S.sound) return;
  try {
    audioContext().resume();
    const t = ac.currentTime,
      size = Math.round(ac.sampleRate * 1.6),
      buffer = ac.createBuffer(1, size, ac.sampleRate),
      data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const noise = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      low = ac.createOscillator();
    noise.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(5000, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + 1.4);
    low.type = "triangle";
    low.frequency.setValueAtTime(150, t);
    low.frequency.exponentialRampToValueAtTime(32, t + 0.7);
    const out = (volume, d) => {
      const g = ac.createGain();
      g.gain.setValueAtTime(volume, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      g.connect(ac.destination);
      return g;
    };
    noise.connect(filter).connect(out(0.3, 1.5));
    low.connect(out(0.35, 0.8));
    noise.start(t);
    low.start(t);
    low.stop(t + 0.8);
  } catch (e) {}
}

export const playTune = (a) => a.forEach((f, i) => setTimeout(() => beep(f, 0.14), i * 110));
