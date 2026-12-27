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

// Ruído com filtro que anda de from até to; grain faz o volume falhar, como pedrinhas caindo
function rustle(kind, from, to, volume, length, { attack = 0.005, grain = 0 } = {}) {
  const t = ac.currentTime;
  const size = Math.round(ac.sampleRate * length);
  const buffer = ac.createBuffer(1, size, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let loud = 1;
  for (let i = 0; i < size; i++) {
    if (grain && i % 400 === 0) loud = Math.random() < grain ? 0.05 : 0.3 + Math.random();
    data[i] = (Math.random() * 2 - 1) * loud;
  }
  const noise = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const g = ac.createGain();
  noise.buffer = buffer;
  filter.type = kind;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(volume, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, t + length);
  noise.connect(filter).connect(g).connect(ac.destination);
  noise.start(t);
}
function effect(play) {
  if (!S.sound) return;
  try {
    audioContext().resume();
    play(ac.currentTime);
  } catch (e) {}
}

// Trovão: o estalo seco, o estrondo e o ronco que rola para longe
export const thunder = () =>
  effect(() => {
    rustle("highpass", 2600, 900, 0.33, 0.35);
    rustle("lowpass", 1800, 120, 0.58, 1.6);
    rustle("lowpass", 260, 60, 0.88, 4.5, { attack: 0.25, grain: 0.35 });
    boom();
  });

// Trovão ao longe, para a derrota contra o JOSÉLIO: só o ronco, baixo, que não cobre a música
export const rumble = () =>
  effect(() => {
    rustle("lowpass", 900, 90, 0.2, 1.6, { attack: 0.03 });
    rustle("lowpass", 240, 60, 0.5, 4.2, { attack: 0.3, grain: 0.35 });
  });

// Raio do Apagão: o mesmo estalo, com um ronco curto, porque ele se repete durante a partida
export const strike = () =>
  effect(() => {
    rustle("highpass", 2600, 900, 0.26, 0.3);
    rustle("lowpass", 1400, 70, 0.5, 1.8, { grain: 0.2 });
  });

// Passivas dos oponentes: linha de pipa que estala, espadas saindo da bainha, onda grave e bomba
export const snap = (force) => effect(() => rustle("highpass", 3400, 1800, 0.2 * force, 0.12));
export const clang = () =>
  effect((t) => {
    rustle("bandpass", 2400, 5200, 0.22, 0.25);
    for (const [f, v] of [
      [1180, 0.05],
      [1770, 0.035],
      [2950, 0.02],
    ]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.7);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.72);
    }
  });
export const hum = (length) =>
  effect((t) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = "sawtooth";
    g.gain.setValueAtTime(0.0001, t);
    // seis pulsos, como uma caixa de som no máximo
    for (let i = 0; i < 6; i++) {
      const at = t + (length * i) / 6;
      o.frequency.setValueAtTime(110, at);
      o.frequency.exponentialRampToValueAtTime(48, at + length / 7);
      g.gain.setValueAtTime(0.13, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.01, at + length / 6.2);
    }
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + length);
  });
export const blast = () =>
  effect(() => {
    rustle("lowpass", 900, 60, 0.6, 0.45);
    rustle("highpass", 1800, 700, 0.08, 0.12);
  });

// Barra se desfazendo em grãos
export const crumble = (length) =>
  effect(() => rustle("bandpass", 2600, 1100, 0.3, length, { attack: 0.3, grain: 0.7 }));

// Raiva: um grave que treme e sobe
export const growl = (length) =>
  effect((t) => {
    const o = ac.createOscillator();
    const shake = ac.createOscillator();
    const depth = ac.createGain();
    const g = ac.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(38, t);
    o.frequency.exponentialRampToValueAtTime(92, t + length);
    shake.frequency.setValueAtTime(9, t);
    shake.frequency.linearRampToValueAtTime(26, t + length);
    depth.gain.value = 0.05;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + length * 0.9);
    g.gain.linearRampToValueAtTime(0.0001, t + length);
    shake.connect(depth).connect(g.gain);
    o.connect(g).connect(ac.destination);
    for (const x of [o, shake]) {
      x.start(t);
      x.stop(t + length);
    }
  });

export const playTune = (a) => a.forEach((f, i) => setTimeout(() => beep(f, 0.14), i * 110));
