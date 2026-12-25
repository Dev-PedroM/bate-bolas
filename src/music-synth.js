// Os instrumentos do jogo, gerados na hora, sem arquivos de áudio
const hertz = (n) => 440 * 2 ** ((n - 69) / 12);

// Ruído branco, a base da bateria, da torcida e do mar. Um só por canal de áudio
const noises = new WeakMap();
function noiseBuffer(ac) {
  if (!noises.has(ac)) {
    const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noises.set(ac, buffer);
  }
  return noises.get(ac);
}

// Monta os canais e devolve play(evento, instante, duração do passo)
export function createSynth(ac, out) {
  const noise = noiseBuffer(ac);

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
    { to = from, side = 0, cutoff = 0, detune = 0, hold = 0.6, attack = 0.006 } = {},
  ) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.detune.value = detune;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.value = 0; // sem isto a nota pode começar com um estalo
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume, at + attack);
    g.gain.setValueAtTime(volume, at + Math.max(attack + 0.001, length * hold));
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
    g.gain.value = 0;
    g.gain.setValueAtTime(rise ? 0.0001 : volume, at);
    if (rise) g.gain.exponentialRampToValueAtTime(volume, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    n.connect(f).connect(g).connect(out);
    n.start(at, Math.random());
    n.stop(at + length + 0.02);
  }

  const vol = (e) => e.g ?? 1; // volume da nota: 1 é o normal
  const voices = {
    lead(e, at, step) {
      const f = hertz(e.n);
      const length = e.d * step * 0.95;
      for (const detune of [-7, 7]) {
        const o = tone("sawtooth", f, at, length, 0.062 * vol(e), { detune, cutoff: 3800, hold: 0.8 });
        if (e.d > 3) {
          // vibrato só nas notas longas
          for (let k = 0; k < length * 12; k++)
            o.frequency.linearRampToValueAtTime(f * (k % 2 ? 1.008 : 0.992), at + 0.12 + k / 12);
        }
      }
      tone("square", f, at, length, 0.034 * vol(e), { cutoff: 3400 });
      tone("square", f, at + step * 3, length * 0.7, 0.012 * vol(e), { cutoff: 1800, side: 0.5 }); // eco
    },
    bass(e, at, step) {
      tone("sawtooth", hertz(e.n), at, e.d * step * 0.9, 0.06 * vol(e), { cutoff: 1000, hold: 0.4 });
      tone("triangle", hertz(e.n), at, e.d * step, 0.045 * vol(e), { hold: 0.5 });
    },
    stab(e, at, step) {
      for (const side of [-0.35, 0.35])
        tone("sawtooth", hertz(e.n), at, e.d * step, 0.026 * vol(e), {
          side,
          detune: side * 25,
          cutoff: 2600,
          hold: 0.3,
        });
    },
    arp: (e, at, step) =>
      tone("square", hertz(e.n), at, step * 0.9, 0.045 * vol(e), { side: e.p, cutoff: 2400, hold: 0.2 }),
    kick: (e, at) => tone("sine", 150, at, 0.13, 0.13 * vol(e), { to: 45, hold: 0.1 }),
    snare(e, at) {
      hiss("highpass", 1400, at, 0.15, 0.09);
      tone("triangle", 210, at, 0.09, 0.09, { to: 120, hold: 0.1 });
    },
    hat: (e, at) => hiss("highpass", 7500, at, e.d > 1 ? 0.09 : 0.035, 0.028),
    hit: (e, at) => tone("sine", e.n, at, 0.07, 0.09, { to: e.n * 0.55, side: e.p, hold: 0.1 }),
    // ----- Timbres das músicas da campanha -----
    // cravo: ataque seco, uma oitava dobrada
    harpsi(e, at, step) {
      const length = Math.max(0.16, e.d * step * 1.3);
      tone("sawtooth", hertz(e.n), at, length, 0.075 * vol(e), { side: e.p, cutoff: 5200, hold: 0.04 });
      tone("square", hertz(e.n + 12), at, length * 0.6, 0.022 * vol(e), {
        side: e.p,
        cutoff: 6500,
        hold: 0.04,
      });
    },
    strings(e, at, step) {
      const length = e.d * step;
      for (const side of [-0.3, 0.3])
        tone("sawtooth", hertz(e.n), at, length, 0.05 * vol(e), {
          side,
          detune: side * 30,
          cutoff: 2600,
          hold: 0.85,
          attack: Math.min(0.05, length / 3),
        });
    },
    brass(e, at, step) {
      const length = e.d * step * 0.96;
      const attack = Math.min(0.035, length / 3);
      for (const detune of [-9, 9])
        tone("sawtooth", hertz(e.n), at, length, 0.06 * vol(e), { detune, cutoff: 2300, hold: 0.8, attack });
      tone("square", hertz(e.n - 12), at, length, 0.03 * vol(e), { cutoff: 1300, hold: 0.8, attack });
    },
    choir(e, at, step) {
      const length = e.d * step;
      const attack = Math.min(0.18, length / 3);
      for (const side of [-0.6, 0.6])
        tone("triangle", hertz(e.n), at, length, 0.04 * vol(e), {
          side,
          detune: side * 18,
          hold: 0.8,
          attack,
        });
      tone("sawtooth", hertz(e.n), at, length, 0.014 * vol(e), { cutoff: 1100, hold: 0.8, attack });
    },
    marimba(e, at, step) {
      const length = Math.max(0.28, e.d * step);
      tone("sine", hertz(e.n), at, length, 0.15 * vol(e), { side: e.p, hold: 0.05 });
      tone("triangle", hertz(e.n + 12), at, length * 0.6, 0.045 * vol(e), { side: e.p, hold: 0.05 });
      tone("sine", hertz(e.n + 24), at, 0.07, 0.05 * vol(e), { side: e.p, hold: 0.05 });
    },
    whistle(e, at, step) {
      const f = hertz(e.n);
      const length = e.d * step * 0.9;
      tone("square", f, at, length, 0.05 * vol(e), { cutoff: 2800, hold: 0.7 });
      tone("triangle", f, at, length, 0.07 * vol(e), { detune: 6, hold: 0.7 });
      tone("square", f, at + step * 3, length * 0.6, 0.012 * vol(e), { cutoff: 1800, side: -0.5 }); // eco
    },
    // escorregão: a nota despenca
    fall: (e, at, step) =>
      tone("square", hertz(e.n), at, e.d * step, 0.06 * vol(e), {
        to: hertz(e.n - 26),
        cutoff: 3000,
        hold: 0.7,
      }),
    // grave de funk, com um "estalo" no começo para aparecer também no celular
    sub(e, at, step) {
      const f = hertz(e.n);
      tone("sine", f * 1.6, at, 0.05, 0.08 * vol(e), { to: f });
      tone("triangle", f, at, e.d * step, 0.11 * vol(e), { hold: 0.6 });
      tone("sawtooth", f, at, e.d * step * 0.8, 0.045 * vol(e), { cutoff: 800, hold: 0.4 });
    },
    skank: (e, at, step) =>
      tone("square", hertz(e.n), at, e.d * step * 0.8, 0.024 * vol(e), {
        side: 0.3,
        cutoff: 2600,
        hold: 0.3,
      }),
    clap(e, at) {
      for (const late of [0, 0.012, 0.026]) hiss("bandpass", 1700, at + late, 0.1, 0.1 * vol(e));
    },
    tom: (e, at) => tone("sine", e.n, at, 0.16, 0.1 * vol(e), { to: e.n * 0.6, side: e.p, hold: 0.1 }),
    taiko(e, at) {
      tone("sine", 130, at, 0.32, 0.17 * vol(e), { to: 52, side: e.p, hold: 0.1 });
      tone("triangle", 200, at, 0.12, 0.06 * vol(e), { to: 90, side: e.p, hold: 0.1 });
      hiss("lowpass", 900, at, 0.09, 0.1 * vol(e));
    },
    shaker: (e, at) => hiss("highpass", 6000, at, 0.05, 0.022 * vol(e)),
    crash: (e, at) => hiss("highpass", 4500, at, 1.3, 0.06 * vol(e)),
    // onda do mar: sobe, quebra e volta
    wave: (e, at, step) => hiss("lowpass", 1400, at, e.d * step, 0.09 * vol(e), e.d * step * 0.6),
    crowd: (e, at, step) => hiss("bandpass", 900, at, e.d * step * 1.15, 0.07, e.d * step),
  };
  return (e, at, step) => voices[e.v](e, at, step);
}
