// Uma música para cada oponente da campanha, todas variações do tema (music-score.js).
// O motivo que as une é a subida do tema: A, D, E, F. Cada oponente toca essa ideia do seu jeito.
// A chave de cada música é o campo "m" do oponente, em config.js.
import { BAR, HARMONY, LEAD, midi } from "./music-score.js";

const QUALITY = {
  "": [0, 4, 7],
  m: [0, 3, 7],
};
// "Gm" vira as notas G3, Bb3 e D4 (em números MIDI)
function chordNotes(name) {
  const [, root, quality] = /^([A-G][#b]?)(.*)$/.exec(name);
  return QUALITY[quality].map((n) => midi(root + "3") + n);
}

const range = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);

// Folha em branco com n compassos e as ferramentas para escrever nela
function sheet(bars, options) {
  const steps = Array.from({ length: bars * BAR }, () => []);
  const put = (at, event) => steps[at].push(event);
  return {
    ...options,
    steps,
    put,
    // melodia: um texto por compasso, "nota:duração"; extra vale para todas as notas (volume, lado, transposição)
    melody(voice, from, lines, { up = 0, ...extra } = {}) {
      lines.forEach((line, i) => {
        let at = (from + i) * BAR;
        for (const token of line.split(" ")) {
          const [name, length] = token.split(":");
          if (name !== "-") put(at, { v: voice, n: midi(name) + up, d: Number(length), ...extra });
          at += Number(length);
        }
        if (at !== (from + i + 1) * BAR)
          throw new Error(`Compasso ${from + i + 1} não fecha 16 passos: ${line}`);
      });
    },
    // os mesmos passos em vários compassos
    beat(voice, barList, places, event = {}) {
      for (const bar of barList) for (const s of places) put(bar * BAR + s, { v: voice, ...event });
    },
    // acordes inteiros nos passos pedidos
    chords(voice, from, names, places, { d = 1, up = 0, ...extra } = {}) {
      names.forEach((name, i) => {
        for (const s of places)
          for (const n of chordNotes(name)) put((from + i) * BAR + s, { v: voice, n: n + up, d, ...extra });
      });
    },
    // baixo: [passo, semitons acima da fundamental, duração]; as fundamentais ficam entre low e low + 11
    bassline(voice, from, roots, places, { low = 38, up = 0, ...extra } = {}) {
      roots.forEach((root, i) => {
        const n = low + ((((midi(root.replace(/^([A-G][#b]?).*$/, "$1") + "3") + up - low) % 12) + 12) % 12);
        for (const [s, above, d] of places)
          put((from + i) * BAR + s, { v: voice, n: n + above, d, ...extra });
      });
    },
    // o "pianinho" do final do tema, com o timbre de cada música; order é o desenho das notas do acorde
    arpeggio(voice, from, names, { up = 12, order = [0, 1, 2], grow = false, ...extra } = {}) {
      names.forEach((name, i) => {
        const notes = chordNotes(name);
        for (let s = 0; s < BAR; s++) {
          const octave = 12 * (Math.floor(s / order.length) % 2);
          const g = grow ? 0.45 + (0.55 * (i * BAR + s)) / (names.length * BAR) : 1;
          put((from + i) * BAR + s, {
            v: voice,
            n: notes[order[s % order.length]] + up + octave,
            d: 1,
            p: s % 2 ? 0.4 : -0.4,
            ...extra,
            g: g * (extra.g ?? 1),
          });
        }
      });
    },
    // segunda voz: a nota do acorde logo abaixo da melodia que main está tocando
    harmonize(voice, main, from, names, { up = 0, ...extra } = {}) {
      names.forEach((name, i) => {
        const tones = chordNotes(name).map((n) => (n + up) % 12);
        for (let s = 0; s < BAR; s++) {
          const at = (from + i) * BAR + s;
          const top = steps[at].find((e) => e.v === main);
          if (!top) continue;
          let n = top.n - 3;
          while (!tones.includes(n % 12)) n--;
          put(at, { v: voice, n, d: top.d, ...extra });
        }
      });
    },
    // rebatidas de tênis, de um lado para o outro, em todos os compassos: a assinatura do jogo
    rally() {
      for (const bar of range(0, bars)) {
        put(bar * BAR + 2, { v: "hit", n: 900, p: -0.8 });
        put(bar * BAR + 10, { v: "hit", n: 700, p: 0.8 });
      }
    },
  };
}

const finish = ({ steps, bpm, swing = 0, gain = 1 }) => ({ steps, bpm, swing, gain });

// RALÉZITO: batida de funk e muita ambição. Na parte B a melodia tenta subir três vezes, cada vez mais alto,
// alcança o topo por um instante e despenca: vontade ele tem, falta a habilidade.
function ralezito() {
  const m = sheet(20, { bpm: 130, gain: 0.92 });
  const A = "Dm Dm Bb C Dm Dm Bb C".split(" ");
  const B = "Gm A Dm Dm Gm A Bb A".split(" ");
  const C = "Dm Dm Gm A".split(" ");
  m.melody(
    "whistle",
    0,
    [
      "A4:3 D5:3 E5:4 F5:3 D5:3",
      "-:3 D5:3 C5:2 A4:4 -:4",
      "Bb4:3 D5:3 F5:4 G5:3 F5:3",
      "E5:3 C5:3 E5:6 -:4",
      "A4:3 D5:3 E5:4 F5:3 D5:3",
      "-:3 D5:3 C5:2 D5:2 F5:2 A5:4",
      "Bb5:3 A5:3 F5:4 D5:3 F5:3",
      "G5:3 E5:3 C5:2 E5:4 -:4",
      "G4:2 Bb4:2 D5:2 G5:4 -:2 F5:2 D5:2",
      "A4:2 C#5:2 E5:2 A5:4 -:2 G5:2 E5:2",
      "D5:2 F5:2 A5:2 D6:3 C6:3 A5:2 F5:2",
      "-:4 A5:2 G5:2 F5:2 D5:6",
      "G5:2 A5:2 Bb5:2 D6:4 -:2 C6:2 Bb5:2",
      "A5:2 B5:2 C#6:2 E6:4 -:2 C#6:2 A5:2",
      "D6:3 E6:3 F6:4 -:6",
      "-:8 A4:2 G4:2 E4:2 C#4:2",
    ],
    { g: 1.15 },
  );
  m.put(15 * BAR, { v: "fall", n: midi("F6"), d: 6 });
  const all = range(0, 20);
  const full = all.filter((bar) => bar < 14 || bar > 15);
  const groove = [
    [0, 0, 3],
    [3, 0, 2],
    [6, 12, 1],
    [7, 0, 2],
    [10, 0, 2],
    [12, 7, 2],
  ];
  m.bassline("sub", 0, [...A, ...B.slice(0, 6)], groove, { g: 0.72 });
  m.bassline("sub", 14, ["Bb", "A"], [[0, 0, 6]], { g: 0.72 });
  m.bassline("sub", 16, C, groove, { g: 0.72 });
  m.chords("stab", 0, A, [3, 6], { up: 12, d: 1 });
  m.chords("stab", 8, B, [0, 3, 6], { up: 12, d: 1 });
  m.arpeggio("arp", 16, C, { grow: true });
  // tamborzão: grave, caixa e atabaques
  m.beat("kick", full, [0, 7, 10], { g: 0.85 });
  m.beat("snare", full, [3, 6, 12]);
  m.beat("clap", range(8, 14), [4, 12]);
  m.beat("clap", range(16, 20), [0, 3, 6, 10, 12], { g: 0.8 });
  m.beat("tom", full, [14], { n: 330, p: 0.4 });
  m.beat("tom", full, [2, 15], { n: 230, p: -0.4 });
  m.beat("shaker", full, range(0, 16), { g: 1.5 });
  m.beat("kick", [14, 15], [0]);
  m.beat("snare", [19], [13, 14, 15]);
  m.put(13 * BAR, { v: "crowd", d: 28 }); // a torcida acredita...
  m.put(18 * BAR, { v: "crowd", d: 32 });
  m.rally();
  return finish(m);
}

// SRTA. BALARUFFAS: cravo e cordas de salão, com escalas velozes. Na parte C ela disputa ponto a ponto
// consigo mesma: um cravo pergunta à esquerda e outro responde mais alto à direita.
function balaruffas() {
  const m = sheet(24, { bpm: 150, gain: 1.25 });
  const A = "Dm A Dm C F C Gm A".split(" ");
  const B = "F C Dm Am Bb F Gm A".split(" ");
  const C = "Dm Gm C A".split(" ");
  const D = "Dm Dm Gm A".split(" ");
  m.melody(
    "harpsi",
    0,
    [
      "D5:1 E5:1 F5:1 D5:1 A5:2 F5:2 D5:1 E5:1 F5:1 G5:1 A5:2 D5:2",
      "C#5:1 D5:1 E5:1 C#5:1 A5:2 E5:2 C#5:1 D5:1 E5:1 F5:1 G5:2 E5:2",
      "F5:1 G5:1 A5:1 F5:1 D6:2 A5:2 F5:1 G5:1 A5:1 Bb5:1 C6:2 A5:2",
      "E5:1 F5:1 G5:1 E5:1 C6:2 G5:2 E5:1 F5:1 G5:1 A5:1 Bb5:2 G5:2",
      "A5:1 G5:1 F5:1 G5:1 A5:1 Bb5:1 C6:1 A5:1 F6:4 C6:2 A5:2",
      "G5:1 F5:1 E5:1 F5:1 G5:1 A5:1 Bb5:1 G5:1 E6:4 C6:2 G5:2",
      "Bb5:1 A5:1 G5:1 A5:1 Bb5:1 C6:1 D6:1 Bb5:1 G6:3 F6:1 D6:2 Bb5:2",
      "A5:1 B5:1 C#6:1 D6:1 E6:1 D6:1 C#6:1 B5:1 A5:2 G5:2 E5:2 C#5:2",
    ],
    { g: 1.55 },
  );
  m.melody(
    "strings",
    8,
    [
      "C5:3 F5:3 G5:2 A5:4 G5:2 F5:2",
      "E5:3 G5:3 C6:6 -:2 Bb5:2",
      "A5:3 F5:3 D5:2 F5:4 G5:2 A5:2",
      "C6:6 B5:2 A5:6 -:2",
      "Bb5:3 D6:3 C6:2 Bb5:4 A5:2 G5:2",
      "A5:3 C6:3 Bb5:2 A5:4 G5:2 F5:2",
      "G5:3 A5:3 Bb5:2 D6:4 C6:2 Bb5:2",
      "A5:4 C#6:4 E6:4 G6:4",
    ],
    { g: 1.7 },
  );
  m.melody(
    "harpsi",
    16,
    [
      "D6:1 C6:1 Bb5:1 A5:1 G5:1 F5:1 E5:1 D5:1 -:8",
      "G5:1 A5:1 Bb5:1 C6:1 D6:1 C6:1 Bb5:1 A5:1 -:8",
      "E6:1 D6:1 C6:1 Bb5:1 A5:1 G5:1 F5:1 E5:1 -:8",
      "A5:1 B5:1 C#6:1 D6:1 E6:1 D6:1 C#6:1 B5:1 A5:1 G5:1 F5:1 E5:1 C#5:2 A4:2",
    ],
    { p: -0.7, g: 1.5 },
  );
  m.melody(
    "harpsi",
    16,
    [
      "-:8 F6:1 E6:1 D6:1 C6:1 Bb5:1 A5:1 G5:1 F5:1",
      "-:8 Bb5:1 C6:1 D6:1 E6:1 F6:1 E6:1 D6:1 Bb5:1",
      "-:8 G6:1 F6:1 E6:1 D6:1 C6:1 Bb5:1 A5:1 G5:1",
      "C#6:1 D6:1 E6:1 F6:1 G6:1 F6:1 E6:1 D6:1 C#6:1 B5:1 A5:1 G5:1 E5:2 C#5:2",
    ],
    { p: 0.7, g: 1.5 },
  );
  m.chords("strings", 0, A, [0, 8], { d: 6, up: 12, g: 0.24 });
  m.arpeggio("harpsi", 8, B, { order: [0, 2, 1, 2], g: 0.4 });
  m.chords("strings", 16, C, [0, 4, 8, 12], { d: 2, up: 12, g: 0.3 });
  m.arpeggio("harpsi", 20, D, { order: [0, 1, 2, 1], g: 1.2, grow: true });
  m.chords("strings", 20, D, [0], { d: 15, up: 12, g: 0.25 });
  const walk = [
    [0, 0, 2],
    [2, 12, 2],
    [4, 7, 2],
    [6, 12, 2],
    [8, 0, 2],
    [10, 12, 2],
    [12, 7, 2],
    [14, 12, 2],
  ];
  m.bassline("bass", 0, [...A, ...B, ...C], walk, { g: 0.85 });
  m.bassline("bass", 20, D, [
    [0, 0, 6],
    [8, 7, 6],
  ]);
  // marcha de gala
  m.beat("kick", range(0, 20), [0, 8]);
  m.beat("snare", range(0, 20), [4, 12]);
  m.beat(
    "hat",
    range(0, 24),
    range(0, 16).filter((s) => s % 2 === 0),
    { d: 1 },
  );
  m.beat("snare", [7, 15, 19, 23], [13, 14, 15]);
  m.beat("taiko", [0, 8, 16], [0], { g: 0.8 });
  m.beat("crash", [0, 8, 16], [0], { g: 0.6 });
  m.beat("kick", range(20, 24), [0]);
  m.put(22 * BAR, { v: "crowd", d: 32 });
  m.rally();
  return finish(m);
}

// PRAIEIRO: o tema virado em rock pesado e arrastado, na guitarra 8-bit. A caixa bate uma vez só por compasso,
// metade das outras músicas, e os passos ímpares atrasam. Abre com um riff próprio, que desce de meio em meio tom;
// depois a guitarra canta a melodia do tema, e na parte B entra uma segunda guitarra.
function praieiro() {
  const m = sheet(24, { bpm: 96, swing: 0.3, gain: 1.35 });
  const A = HARMONY.slice(0, 8);
  const B = HARMONY.slice(8, 16);
  const C = HARMONY.slice(16);
  const RIFF = "D3:2 D3:1 -:1 A3:3 G#3:1 G3:2 F3:2 Eb3:2 C3:2";
  const riffs = [RIFF, "D3:2 D3:1 -:1 F3:3 Eb3:1 D3:6 -:2", RIFF, "D3:2 D3:1 -:1 F3:3 G3:1 A3:4 C4:2 A3:2"];
  m.melody("power", 0, riffs);
  m.melody("bass", 0, riffs, { up: -12, g: 0.6 });
  m.melody(
    "guitar",
    0,
    [
      // responde ao riff com pedaços do tema
      "-:16",
      "-:8 A4:2 D5:2 E5:1 F5:3",
      "-:16",
      "-:8 E5:2 G5:2 A5:4",
      // parte A do tema, com as notas mais largas
      "A4:4 D5:4 E5:2 F5:6",
      "E5:2 D5:2 C5:2 D5:2 A4:6 G4:2",
      "Bb4:4 D5:4 F5:2 G5:6",
      "F5:2 D5:2 E5:2 G5:2 C5:2 E5:6",
      "A5:6 G5:2 F5:2 E5:2 F5:2 D5:2",
      "C5:3 F5:3 A5:6 G5:2 F5:2",
      "Bb5:6 A5:2 G5:2 D5:2 G5:2 Bb4:2",
      "A4:2 C#5:2 E5:2 G5:2 A5:8",
      // parte B do tema, que sobe até o topo
      "D5:2 -:2 D5:2 F5:4 D5:2 Bb4:4",
      "E5:2 -:2 E5:2 G5:4 E5:2 C5:4",
      "F5:3 A5:3 D6:6 C6:2 A5:2",
      "A5:10 -:2 A4:2 C5:2",
      "D5:2 -:2 D5:2 F5:4 G5:2 F5:4",
      "G5:2 -:2 G5:2 C6:4 Bb5:2 G5:4",
      "A5:3 F5:3 C5:2 F5:4 A5:4",
      "G5:4 E5:4 C#5:4 A4:4",
    ],
    { g: 1.5 },
  );
  m.harmonize("guitar", "guitar", 12, B, { g: 0.7 });
  const chug = [
    [0, 0, 4],
    [4, 0, 1],
    [6, 0, 1],
    [7, 0, 1],
    [10, 0, 2],
    [12, 0, 1],
    [14, 0, 1],
    [15, 0, 1],
  ];
  m.bassline("power", 4, [...A, ...B], chug, { low: 45, g: 0.7 });
  m.bassline("bass", 4, [...A, ...B], chug, { g: 0.6 });
  // o final do tema: a guitarra limpa dedilha e cresce até o riff voltar
  m.arpeggio("pluck", 20, C, { grow: true });
  m.bassline("bass", 20, C, [[0, 0, 12]]);
  m.bassline("power", 22, C.slice(2), [[0, 0, 14]], { low: 45, g: 0.6 });
  // bateria arrastada: bumbo no começo, caixa só no meio do compasso
  const band = range(0, 20);
  m.beat("kick", band, [0, 3, 10], { g: 0.75 });
  m.beat("snare", band, [8]);
  m.beat("clap", band, [8], { g: 0.6 });
  m.beat("hat", band, [0, 4, 8, 12], { d: 2 });
  m.beat("hat", band, [2, 3, 6, 7, 10, 11, 14, 15], { d: 1 });
  m.beat("kick", range(20, 24), [0, 8]);
  m.beat("hat", range(20, 24), [4, 12], { d: 2 });
  m.beat("snare", [3, 11, 19], [12, 14, 15]);
  m.beat("snare", [23], [8, 11, 12, 14, 15]);
  m.beat("crash", [0, 4, 12], [0]);
  m.put(10 * BAR, { v: "crowd", d: 32, g: 0.8 });
  m.put(22 * BAR, { v: "crowd", d: 32, g: 0.8 });
  m.rally();
  return finish(m);
}

// NEGÃO: orquestra de cinema. O motivo chega devagar nos metais, sobre cordas que não param; na parte B ele toma
// a quadra inteira, e na C vira golpes curtos e exatos, de quem não erra.
function negao() {
  const m = sheet(24, { bpm: 152, gain: 0.88 });
  const A = "Dm Dm Bb Bb Gm Gm A A".split(" ");
  const B = "Dm F C Gm Bb F Gm A".split(" ");
  const C = "Dm Eb Dm Eb".split(" ");
  const D = "Dm Dm Gm A".split(" ");
  m.melody(
    "brass",
    0,
    [
      "A4:6 D5:6 E5:4",
      "F5:8 E5:4 D5:4",
      "Bb4:6 D5:6 F5:4",
      "G5:4 F5:8 D5:4",
      "Bb4:6 D5:6 G5:4",
      "A5:4 Bb5:8 G5:4",
      "A5:12 E5:4",
      "G5:4 E5:4 C#5:4 E5:4",
      "D5:3 F5:3 A5:2 D6:6 C6:2",
      "A5:3 C6:3 F6:4 E6:2 D6:2 C6:2",
      "E6:6 D6:2 C6:4 G5:4",
      "Bb5:3 D6:3 G5:4 A5:2 Bb5:2 C6:2",
      "D6:6 C6:2 Bb5:4 F5:4",
      "C6:6 Bb5:2 A5:4 C6:4",
      "Bb5:3 A5:3 G5:2 D6:4 Bb5:4",
      "A5:4 C#6:4 E6:6 -:2",
      "D5:1 -:1 D5:1 D5:1 -:2 F5:2 D5:1 -:1 D5:1 D5:1 -:2 A5:2",
      "Eb5:1 -:1 Eb5:1 Eb5:1 -:2 G5:2 Eb5:1 -:1 Eb5:1 Eb5:1 -:2 Bb5:2",
      "A5:1 -:1 A5:1 A5:1 -:2 D6:2 C6:2 A5:2 F5:2 D5:2",
      "Bb5:1 -:1 Bb5:1 Bb5:1 -:2 Eb6:2 D6:2 Bb5:2 G5:2 Eb5:2",
    ],
    { g: 1.25 },
  );
  // cordas em semicolcheias, sem descanso
  m.arpeggio("strings", 0, [...A, ...B, ...C], { up: 0, order: [0, 0, 2, 0, 1, 0, 2, 0], g: 0.32 });
  m.arpeggio("arp", 20, D, { grow: true, g: 0.9 });
  m.chords("strings", 20, D, [0], { d: 15, up: 0, g: 0.35 });
  m.chords("choir", 4, A.slice(4), [0], { d: 16, up: 12, g: 0.8 });
  m.chords("choir", 8, B, [0], { d: 16, up: 12, g: 0.55 });
  m.chords("choir", 20, D, [0], { d: 16, up: 12, g: 0.5 });
  m.bassline("bass", 0, A, [
    [0, 0, 7],
    [8, 0, 3],
    [11, 0, 4],
  ]);
  const drive = [0, 2, 3, 6, 8, 10, 11, 14].map((s) => [s, 0, 1]);
  m.bassline("bass", 8, [...B, ...C], drive, { g: 0.85 });
  m.bassline("bass", 20, D, [[0, 0, 14]]);
  // tambores
  m.beat("taiko", range(0, 8), [0, 3, 6], { p: -0.3, g: 0.8 });
  m.beat("taiko", range(0, 8), [11, 14], { p: 0.3, g: 0.65 });
  m.beat("snare", range(4, 8), [8]);
  m.beat("kick", range(8, 20), [0, 6, 10]);
  m.beat("snare", range(8, 20), [4, 12]);
  m.beat("taiko", range(8, 20), [0, 8], { g: 0.7 });
  m.beat(
    "hat",
    range(8, 20),
    range(0, 16).filter((s) => s % 2 === 0),
    { d: 1 },
  );
  m.beat("crash", [0, 8, 12, 16], [0]);
  m.beat("taiko", [20, 21], [0, 8]);
  m.beat("taiko", [22], [0, 4, 8, 12]);
  m.beat("taiko", [23], [0, 2, 4, 6, 8, 10, 12, 13, 14, 15]);
  m.beat("snare", [7, 15, 19], [13, 14, 15]);
  m.put(6 * BAR, { v: "crowd", d: 32 });
  m.put(22 * BAR, { v: "crowd", d: 32 });
  m.rally();
  return finish(m);
}

// JOSÉLIO: o tema original, nota por nota, em versão de batalha final. Depois do suspense ele volta um tom acima,
// com uma segunda voz; finge que acabou; sobe de meio em meio tom e cai de novo no começo, sem fim.
function joselio() {
  const m = sheet(48, { bpm: 164, gain: 0.92 });
  const theme = LEAD.slice(0, 16);
  const harmony = HARMONY.slice(0, 16);
  const C = HARMONY.slice(16);
  const RISE = ["Dm", "D#m", "Em", "Gm", "Gm", "A", "A", "A"];
  const climb = "A4:3 D5:3 E5:2 F5:4 E5:2 D5:2";
  m.melody("lead", 0, theme);
  m.melody("lead", 20, theme, { up: 2, g: 1.1 });
  m.harmonize("brass", "lead", 8, harmony.slice(8), { g: 0.4 });
  m.harmonize("brass", "lead", 20, harmony, { up: 2, g: 0.45 });
  // falso final: um acorde longo, o coração batendo e o motivo sozinho, ao longe
  m.melody("choir", 36, ["B4:6 E5:6 F#5:4", "G5:16", "B4:6 E5:6 F#5:4", "G5:8 F#5:4 E5:4"], { g: 2 });
  // a subida sem fim
  range(0, 3).forEach((i) => m.melody("lead", 40 + i, [climb], { up: i, g: 1.1 }));
  m.melody(
    "lead",
    43,
    [
      "D5:3 G5:3 A5:2 Bb5:4 A5:2 G5:2",
      "Bb5:3 A5:3 G5:2 D6:8",
      "E6:3 C#6:3 A5:2 E6:8",
      "A5:2 C#6:2 E6:2 G6:2 A6:8",
      "G6:2 E6:2 C#6:2 A5:2 G5:2 E5:2 C#5:2 -:2",
    ],
    { g: 1.1 },
  );
  m.harmonize("brass", "lead", 40, RISE, { g: 0.45 });
  const sections = [
    [0, harmony, 0],
    [16, C, 0],
    [20, harmony, 2],
    [36, ["Dm", "Dm", "Bb", "A"], 2],
    [40, RISE, 0],
  ];
  for (const [from, names, up] of sections)
    m.chords("choir", from, names, [0], {
      d: 16,
      up: 12 + up,
      g: from === 0 ? 0.35 : from === 36 ? 0.6 : 0.45,
    });
  // metais curtos nos mesmos lugares do tema
  m.chords("stab", 0, harmony, [0, 6, 10], { up: 12, d: 1 });
  m.chords("stab", 20, harmony, [0, 6, 10], { up: 14, d: 1, g: 0.9 });
  m.chords("stab", 40, RISE, [0, 3, 6, 10, 13], { up: 12, d: 1 });
  m.arpeggio("arp", 16, C, { grow: true });
  m.arpeggio("arp", 40, RISE, { g: 0.35 });
  // baixo: o do tema na primeira volta, a galope depois
  const original = [
    [0, 0, 2],
    [3, 0, 2],
    [6, 12, 1],
    [8, 0, 2],
    [11, 7, 2],
    [14, 12, 1],
  ];
  const gallop = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].map((s) => [s, s === 7 || s === 15 ? 12 : 0, 1]);
  m.bassline("bass", 0, harmony.slice(0, 8), original);
  m.bassline("bass", 8, harmony.slice(8), gallop, { g: 0.8 });
  m.bassline("bass", 16, C, original);
  m.bassline("bass", 20, harmony, gallop, { up: 2, g: 0.8 });
  m.bassline("bass", 36, ["Dm", "Dm", "Bb", "A"], [[0, 0, 15]], { up: 2 });
  m.bassline("bass", 40, RISE, gallop, { g: 0.8 });
  // bateria
  const fight = [...range(0, 16), ...range(20, 36), ...range(40, 48)];
  m.beat("kick", fight, [0, 6, 8, 10]);
  m.beat("kick", [...range(20, 36), ...range(40, 48)], [2, 3, 14, 15]);
  m.beat("snare", fight, [4, 12]);
  m.beat(
    "hat",
    [...fight, ...range(16, 20)],
    range(0, 16).filter((s) => s % 2 === 0),
    { d: 1 },
  );
  m.beat("kick", range(16, 20), [0, 8]);
  m.beat("kick", range(36, 40), [0, 2]); // coração
  m.beat("snare", [7, 15, 19, 27, 35, 47], [13, 14, 15]);
  m.beat("taiko", fight, [0], { g: 0.8 });
  m.beat("taiko", [18], [0, 8]);
  m.beat("taiko", [19, 39], [0, 4, 8, 10, 12, 13, 14, 15]);
  m.beat("crash", [0, 8, 20, 28, 36, 40, 43, 45], [0]);
  for (const bar of [6, 18, 26, 34, 38, 44]) m.put(bar * BAR, { v: "crowd", d: 32 });
  m.put(46 * BAR, { v: "crowd", d: 30, g: 1.3 });
  m.rally();
  return finish(m);
}

export const CAMPAIGN_MUSIC = {
  ralezito: ralezito(),
  balaruffas: balaruffas(),
  praieiro: praieiro(),
  negao: negao(),
  joselio: joselio(),
};
