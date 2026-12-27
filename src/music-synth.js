// Os instrumentos do jogo, gerados na hora, sem arquivos de áudio
const hertz = (n) => 440 * 2 ** ((n - 69) / 12);

// Ruído branco, a base da bateria e da torcida. Um só por canal de áudio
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

// Onda de pulso de 25%, a dos videogames antigos, que o navegador não traz pronta
const pulses = new WeakMap();
function pulseWave(ac) {
  if (!pulses.has(ac)) {
    const real = new Float32Array(48);
    const imag = new Float32Array(48);
    for (let n = 1; n < 48; n++) imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
    pulses.set(ac, ac.createPeriodicWave(real, imag));
  }
  return pulses.get(ac);
}

// Distorção de 16 degraus: satura e "quadricula" o som ao mesmo tempo
const crunch = Float32Array.from(
  { length: 1024 },
  (_, i) => Math.round(Math.tanh((i / 511.5 - 1) * 4) * 8) / 8,
);

// Desliga os nós de uma nota quando a fonte dela termina. Sem isto o navegador continua calculando notas mudas (as da
// distorção, para sempre): o custo cresce até o som chiar e parar no celular
const release = (source, ...nodes) => {
  source.onended = () => {
    for (const n of [source, ...nodes]) n.disconnect();
  };
};

// Monta os canais e devolve play(evento, instante, duração do passo)
export function createSynth(ac, out) {
  const noise = noiseBuffer(ac);

  // um canal por posição (esquerda, direita...), dividido por todas as notas
  const sides = new Map();
  const pan = (value) => {
    if (!value || !ac.createStereoPanner) return out;
    if (!sides.has(value)) {
      const p = ac.createStereoPanner();
      p.pan.value = value;
      p.connect(out);
      sides.set(value, p);
    }
    return sides.get(value);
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
    if (type === "pulse") o.setPeriodicWave(pulseWave(ac));
    else o.type = type;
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
    release(o, last, g);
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
    release(n, f, g);
    n.start(at, Math.random());
    n.stop(at + length + 0.02);
  }

  const vol = (e) => e.g ?? 1; // volume da nota: 1 é o normal
  // Notas somadas passando pela distorção e por uma caixa de guitarra. Devolve os osciladores
  function amp(intervals, n, at, length, volume, { side, cutoff, hold }) {
    const drive = ac.createWaveShaper();
    const cut = ac.createBiquadFilter();
    const cab = ac.createBiquadFilter();
    const g = ac.createGain();
    drive.curve = crunch;
    cut.type = "highpass"; // tira a sobra de grave que a distorção cria
    cut.frequency.value = 80;
    cab.type = "lowpass";
    cab.frequency.value = cutoff;
    g.gain.value = 0;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume, at + 0.005);
    g.gain.setValueAtTime(volume, at + length * hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    drive.connect(cut).connect(cab).connect(g).connect(pan(side));
    const notes = intervals.map((above) => {
      const o = ac.createOscillator();
      o.setPeriodicWave(pulseWave(ac));
      o.frequency.setValueAtTime(hertz(n + above), at);
      o.connect(drive);
      o.start(at);
      o.stop(at + length + 0.02);
      return o;
    });
    release(notes.at(-1), ...notes, drive, cut, cab, g); // todas terminam no mesmo instante
    return notes;
  }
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
    // guitarra 8-bit: onda de pulso estreita, a nota chega "puxada" de baixo e treme em degraus nas longas
    guitar(e, at, step) {
      const f = hertz(e.n);
      const length = e.d * step * 0.96;
      for (const detune of [0, 11]) {
        const o = tone("pulse", f, at, length, (detune ? 0.035 : 0.075) * vol(e), {
          detune,
          cutoff: 4200,
          hold: 0.75,
        });
        if (e.d < 3) continue;
        o.frequency.setValueAtTime(f * 0.944, at);
        o.frequency.setValueAtTime(f * 0.972, at + 0.03);
        o.frequency.setValueAtTime(f, at + 0.06);
        for (let t = 0.3, k = 0; t < length; t += 0.045, k++)
          o.frequency.setValueAtTime(f * [1, 1.01, 1, 0.99][k % 4], at + t);
      }
      tone("pulse", f, at + step * 3, length * 0.6, 0.014 * vol(e), { cutoff: 1800, side: 0.5 }); // eco
    },
    // acorde pesado (fundamental, quinta e oitava) com distorção, gravado duas vezes, uma de cada lado;
    // nota de 1 passo sai abafada, como a palma na corda
    power(e, at, step) {
      const muted = e.d === 1;
      const length = e.d * step * (muted ? 0.8 : 0.95);
      for (const side of [-0.6, 0.6])
        for (const o of amp([0, 7, 12], e.n, at, length, 0.05 * vol(e), {
          side,
          cutoff: muted ? 1300 : 3200,
          hold: muted ? 0.15 : 0.7,
        }))
          o.detune.value = side * 10;
    },
    // guitarra solo com distorção: sustenta mais, chega puxada de baixo e treme nas notas longas
    solo(e, at, step) {
      const f = hertz(e.n);
      const length = e.d * step * 0.97;
      for (const [side, late, k] of [
        [-0.12, 0, 1],
        [0.5, step * 3, 0.2], // eco
      ])
        for (const o of amp([0], e.n, at + late, length, 0.085 * k * vol(e), {
          side,
          cutoff: 4300,
          hold: 0.85,
        })) {
          if (e.d < 3) continue;
          for (const [i, bend] of [0.944, 0.972, 1].entries())
            o.frequency.setValueAtTime(f * bend, at + late + i * 0.03);
          for (let t = 0.28, i = 0; t < length; t += 0.04, i++)
            o.frequency.setValueAtTime(f * [1, 1.012, 1, 0.988][i % 4], at + late + t);
        }
    },
    clap(e, at) {
      for (const late of [0, 0.012, 0.026]) hiss("bandpass", 1700, at + late, 0.1, 0.1 * vol(e));
    },
    // reforços da bateria de rock, tocados junto com kick e snare: o estalo do bumbo e o corpo da caixa
    stomp(e, at) {
      tone("triangle", 190, at, 0.09, 0.12 * vol(e), { to: 60, hold: 0.1 });
      hiss("bandpass", 3200, at, 0.025, 0.09 * vol(e));
    },
    smack(e, at) {
      hiss("bandpass", 2100, at, 0.2, 0.15 * vol(e));
      tone("triangle", 330, at, 0.07, 0.09 * vol(e), { to: 180, hold: 0.1 });
    },
    // tambor de rock, afinado em n
    drum(e, at) {
      tone("triangle", e.n * 1.5, at, 0.22, 0.13 * vol(e), { to: e.n * 0.75, side: e.p, hold: 0.12 });
      hiss("bandpass", 900, at, 0.06, 0.08 * vol(e));
    },
    ride: (e, at) => hiss("bandpass", 8200, at, 0.16, 0.05 * vol(e)),
    tom: (e, at) => tone("sine", e.n, at, 0.16, 0.1 * vol(e), { to: e.n * 0.6, side: e.p, hold: 0.1 }),
    taiko(e, at) {
      tone("sine", 130, at, 0.32, 0.17 * vol(e), { to: 52, side: e.p, hold: 0.1 });
      tone("triangle", 200, at, 0.12, 0.06 * vol(e), { to: 90, side: e.p, hold: 0.1 });
      hiss("lowpass", 900, at, 0.09, 0.1 * vol(e));
    },
    shaker: (e, at) => hiss("highpass", 6000, at, 0.05, 0.022 * vol(e)),
    crash: (e, at) => hiss("highpass", 4500, at, 1.3, 0.06 * vol(e)),
    // piano: martelo rápido e uma nota que vai sumindo, mais escura que o cravo
    piano(e, at, step) {
      const length = Math.max(0.5, e.d * step * 1.4);
      tone("triangle", hertz(e.n), at, length, 0.13 * vol(e), { side: e.p, hold: 0.03, attack: 0.004 });
      tone("sawtooth", hertz(e.n), at, length * 0.7, 0.04 * vol(e), { side: e.p, cutoff: 2200, hold: 0.03 });
      tone("sine", hertz(e.n + 12), at, length * 0.4, 0.03 * vol(e), { side: e.p, hold: 0.03 });
    },
    // órgão de catedral: a nota com oitavas e quinta acima, sem perder força até soltar
    organ(e, at, step) {
      for (const [above, volume] of [
        [0, 0.045],
        [12, 0.03],
        [19, 0.012],
        [24, 0.014],
      ])
        tone("triangle", hertz(e.n + above), at, e.d * step, volume * vol(e), { hold: 0.92, attack: 0.03 });
      tone("square", hertz(e.n), at, e.d * step, 0.014 * vol(e), { cutoff: 1500, hold: 0.92, attack: 0.03 });
    },
    // sino: parciais desafinados de propósito, que somem um depois do outro
    bell(e, at) {
      for (const [ratio, volume, length] of [
        [0.5, 0.05, 3.2],
        [1, 0.07, 2.6],
        [1.19, 0.035, 1.8],
        [2, 0.04, 1.3],
        [2.74, 0.02, 0.8],
      ])
        tone("sine", hertz(e.n) * ratio, at, length, volume * vol(e), { hold: 0.01, attack: 0.003 });
    },
    // golpe de cinema: um grave que afunda, com estrondo
    boom(e, at) {
      tone("sine", 110, at, 1.4, 0.2 * vol(e), { to: 34, hold: 0.05 });
      tone("triangle", 165, at, 0.5, 0.09 * vol(e), { to: 55, hold: 0.05 });
      hiss("lowpass", 700, at, 0.9, 0.16 * vol(e));
    },
    // sopro que cresce até o próximo golpe
    riser: (e, at, step) => hiss("bandpass", 2600, at, e.d * step, 0.07 * vol(e), e.d * step * 0.97),
    crowd: (e, at, step) => hiss("bandpass", 900, at, e.d * step * 1.15, 0.07, e.d * step),
  };
  return (e, at, step) => voices[e.v](e, at, step);
}
