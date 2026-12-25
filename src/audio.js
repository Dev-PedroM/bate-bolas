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

export const playTune = (a) => a.forEach((f, i) => setTimeout(() => beep(f, 0.14), i * 110));
