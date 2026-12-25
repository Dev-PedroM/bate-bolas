// Toca o tema do jogo com sons gerados na hora, sem arquivos de áudio. As notas ficam em music-score.js.
import { S } from "./state.js";
import { audioContext } from "./audio.js";
import { LENGTH, steps } from "./music-score.js";
import { $, load, save } from "./utils.js";

export const VOLUME = 0.4; // volume da música
const QUIET = 0.35; // quanto sobra dela na pausa
const TEMPO = { menu: 132, match: 144, extreme: 160 }; // batidas por minuto

const hertz = (n) => 440 * 2 ** ((n - 69) / 12);

// Monta os canais e devolve play(evento, instante, duração do passo)
export function createSynth(ac, out) {
  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const pan = (value) => {
    if (!value || !ac.createStereoPanner) return out;
    const p = ac.createStereoPanner();
    p.pan.value = value;
    p.connect(out);
    return p;
  };
  function tone(
    type,
    from,
    at,
    length,
    volume,
    { to = from, side = 0, cutoff = 0, detune = 0, hold = 0.6 } = {},
  ) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.detune.value = detune;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume, at + 0.006);
    g.gain.setValueAtTime(volume, at + Math.max(0.007, length * hold));
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    let last = o;
    if (cutoff) {
      last = ac.createBiquadFilter();
      last.type = "lowpass";
      last.frequency.value = cutoff;
      o.connect(last);
    }
    last.connect(g).connect(pan(side));
    o.start(at);
    o.stop(at + length + 0.02);
    return o;
  }
  function hiss(kind, frequency, at, length, volume, rise = 0) {
    const n = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    n.buffer = noise;
    n.loop = true;
    f.type = kind;
    f.frequency.value = frequency;
    g.gain.setValueAtTime(rise ? 0.0001 : volume, at);
    if (rise) g.gain.exponentialRampToValueAtTime(volume, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    n.connect(f).connect(g).connect(out);
    n.start(at, Math.random());
    n.stop(at + length + 0.02);
  }

  const voices = {
    lead(e, at, step) {
      const f = hertz(e.n);
      const length = e.d * step * 0.95;
      for (const detune of [-7, 7]) {
        const o = tone("sawtooth", f, at, length, 0.062, { detune, cutoff: 3800, hold: 0.8 });
        if (e.d > 3) {
          // vibrato só nas notas longas
          for (let k = 0; k < length * 12; k++)
            o.frequency.linearRampToValueAtTime(f * (k % 2 ? 1.008 : 0.992), at + 0.12 + k / 12);
        }
      }
      tone("square", f, at, length, 0.034, { cutoff: 3400 });
      tone("square", f, at + step * 3, length * 0.7, 0.012, { cutoff: 1800, side: 0.5 }); // eco
    },
    bass(e, at, step) {
      tone("sawtooth", hertz(e.n), at, e.d * step * 0.9, 0.06, { cutoff: 1000, hold: 0.4 });
      tone("triangle", hertz(e.n), at, e.d * step, 0.045, { hold: 0.5 });
    },
    stab(e, at, step) {
      for (const side of [-0.35, 0.35])
        tone("sawtooth", hertz(e.n), at, e.d * step, 0.026, {
          side,
          detune: side * 25,
          cutoff: 2600,
          hold: 0.3,
        });
    },
    arp: (e, at, step) =>
      tone("square", hertz(e.n), at, step * 0.9, 0.045, { side: e.p, cutoff: 2400, hold: 0.2 }),
    kick: (e, at) => tone("sine", 150, at, 0.13, 0.13, { to: 45, hold: 0.1 }),
    snare(e, at) {
      hiss("highpass", 1400, at, 0.15, 0.09);
      tone("triangle", 210, at, 0.09, 0.09, { to: 120, hold: 0.1 });
    },
    hat: (e, at) => hiss("highpass", 7500, at, e.d > 1 ? 0.09 : 0.035, 0.028),
    hit: (e, at) => tone("sine", e.n, at, 0.07, 0.09, { to: e.n * 0.55, side: e.p, hold: 0.1 }),
    crowd: (e, at, step) => hiss("bandpass", 900, at, e.d * step * 1.15, 0.07, e.d * step),
  };
  return (e, at, step) => voices[e.v](e, at, step);
}

let synth = null;
let master;
let next = 0; // próximo passo da partitura
let nextTime = 0;

const wanted = () => S.sound && S.music && !document.hidden && performance.now() >= S.musicFrom;
const tempo = () => (S.screen !== "game" ? TEMPO.menu : S.level === "extremo" ? TEMPO.extreme : TEMPO.match);

function tick() {
  // o navegador só libera som depois do primeiro clique ou tecla
  if (!wanted() || !navigator.userActivation?.hasBeenActive) {
    if (master) master.gain.setTargetAtTime(0, audioContext().currentTime, 0.04);
    nextTime = 0;
    return;
  }
  const ac = audioContext();
  if (ac.state !== "running") return void ac.resume();
  if (!synth) {
    master = ac.createGain();
    master.gain.value = 0;
    const limiter = ac.createDynamicsCompressor();
    master.connect(limiter).connect(ac.destination);
    synth = createSynth(ac, master);
  }
  const quiet = S.screen === "game" && S.phase === "pause";
  master.gain.setTargetAtTime(VOLUME * (quiet ? QUIET : 1), ac.currentTime, 0.08);
  if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.06;
  // agenda um pouco à frente, para a música não falhar quando o jogo está ocupado
  while (nextTime < ac.currentTime + 0.25) {
    const step = 60 / tempo() / 4;
    for (const e of steps[next]) synth(e, nextTime, step);
    next = (next + 1) % LENGTH;
    nextTime += step;
  }
}

export function startMusic() {
  S.music = load("bb-music", true) !== false;
  const buttons = [$("music-home"), $("music")];
  // aceso só quando a música está mesmo tocando: com o Som desligado, ela também para
  const show = () => {
    for (const b of buttons) b.setAttribute("aria-pressed", S.music && S.sound);
  };
  for (const b of buttons)
    b.onclick = () => {
      if (S.sound) S.music = !S.music;
      else {
        S.music = true;
        $("snd").click();
      }
      save("bb-music", S.music);
      show();
    };
  $("snd").addEventListener("click", show);
  show();
  setInterval(tick, 60);
  document.addEventListener("visibilitychange", tick);
}
