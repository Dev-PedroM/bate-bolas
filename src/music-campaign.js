// Uma música para cada oponente da campanha, todas variações do tema (music-score.js).
// O motivo que as une é a subida do tema: A, D, E, F. Cada oponente toca essa ideia do seu jeito.
// A chave de cada música é o campo "m" do oponente, em config.js; "campeao" é a de quem vence a campanha, e "derrota", a de quem perde.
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

// Folha em branco com n compassos e as ferramentas para escrever nela. bar é o tamanho do compasso, em passos
function sheet(bars, { bar: size = BAR, ...options }) {
  const steps = Array.from({ length: bars * size }, () => []);
  const put = (at, event) => steps[at].push(event);
  return {
    ...options,
    bar: size,
    steps,
    put,
    // melodia: um texto por compasso, "nota:duração"; extra vale para todas as notas (volume, lado, transposição)
    melody(voice, from, lines, { up = 0, ...extra } = {}) {
      lines.forEach((line, i) => {
        let at = (from + i) * size;
        for (const token of line.split(" ")) {
          const [name, length] = token.split(":");
          if (name !== "-") put(at, { v: voice, n: midi(name) + up, d: Number(length), ...extra });
          at += Number(length);
        }
        if (at !== (from + i + 1) * size)
          throw new Error(`Compasso ${from + i + 1} não fecha ${size} passos: ${line}`);
      });
    },
    // os mesmos passos em vários compassos
    beat(voice, barList, places, event = {}) {
      for (const bar of barList) for (const s of places) put(bar * size + s, { v: voice, ...event });
    },
    // acordes inteiros nos passos pedidos
    chords(voice, from, names, places, { d = 1, up = 0, ...extra } = {}) {
      names.forEach((name, i) => {
        for (const s of places)
          for (const n of chordNotes(name)) put((from + i) * size + s, { v: voice, n: n + up, d, ...extra });
      });
    },
    // baixo: [passo, semitons acima da fundamental, duração]; as fundamentais ficam entre low e low + 11
    bassline(voice, from, roots, places, { low = 38, up = 0, ...extra } = {}) {
      roots.forEach((root, i) => {
        const n = low + ((((midi(root.replace(/^([A-G][#b]?).*$/, "$1") + "3") + up - low) % 12) + 12) % 12);
        for (const [s, above, d] of places)
          put((from + i) * size + s, { v: voice, n: n + above, d, ...extra });
      });
    },
    // o "pianinho" do final do tema, com o timbre de cada música; order é o desenho das notas do acorde
    arpeggio(voice, from, names, { up = 12, order = [0, 1, 2], grow = false, ...extra } = {}) {
      names.forEach((name, i) => {
        const notes = chordNotes(name);
        for (let s = 0; s < size; s++) {
          const octave = 12 * (Math.floor(s / order.length) % 2);
          const g = grow ? 0.45 + (0.55 * (i * size + s)) / (names.length * size) : 1;
          put((from + i) * size + s, {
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
        for (let s = 0; s < size; s++) {
          const at = (from + i) * size + s;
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
        put(bar * size + 2, { v: "hit", n: 900, p: -0.8 });
        put(bar * size + 10, { v: "hit", n: 700, p: 0.8 });
      }
    },
  };
}

// loop: passo para onde a música volta quando termina; once: toca uma vez só, e depois fica o silêncio.
const finish = ({ steps, bar, bpm, swing = 0, gain = 1, loop = 0, once = false }) => ({
  steps,
  bar,
  bpm,
  swing,
  gain,
  loop,
  once,
});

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

// CLASH: rock de guitarra e bateria. A bateria abre sozinha; o riff é a subida do tema (A, D, E, F) em acordes
// pesados; a guitarra canta o tema inteiro; no meio, guitarra e bateria se respondem; e um solo leva a uma virada
// que cai de novo na abertura.
function praieiro() {
  const DRUMS = 0;
  const RIFF = 2;
  const FIRST = 6; // parte A do tema
  const DUEL = 14; // pergunta da guitarra, resposta da bateria
  const SECOND = 18; // parte B do tema, com duas guitarras
  const SOLO = 26;
  const END = 30;
  const m = sheet(32, { bpm: 124, gain: 1.08 });
  const A = HARMONY.slice(0, 8);
  const B = HARMONY.slice(8, 16);
  const [HIGH, MID, LOW] = [230, 165, 115]; // tambores, em hertz
  const drum = (bar, places, n, g = 1) =>
    m.beat("drum", [bar], places, { n, g: g * 1.35, p: n === HIGH ? -0.4 : n === LOW ? 0.4 : 0 });
  const kick = (bars, places) => {
    m.beat("kick", bars, places, { g: 0.7 });
    m.beat("stomp", bars, places);
  };
  const snare = (bars, places, g = 1) => {
    m.beat("snare", bars, places);
    m.beat("smack", bars, places, { g: g * 1.35 });
  };
  // virada de um compasso, da caixa para o tambor mais grave
  const fill = (bar) => {
    snare([bar], [8, 9, 10], 0.8);
    drum(bar, [11, 12], HIGH);
    drum(bar, [13, 14], MID);
    drum(bar, [15], LOW);
  };

  // abertura: só bateria, com a guitarra marcando os golpes
  kick([DRUMS], [0, 3, 6, 8, 10]);
  snare([DRUMS], [4, 12]);
  drum(DRUMS, [1, 2], HIGH);
  drum(DRUMS, [5, 7], MID);
  drum(DRUMS, [13, 14], MID);
  drum(DRUMS, [15], LOW);
  snare([DRUMS + 1], [0, 1, 2, 3]);
  drum(DRUMS + 1, [4, 5, 6, 7], HIGH);
  drum(DRUMS + 1, [8, 9, 10, 11], MID);
  drum(DRUMS + 1, [12, 13], LOW);
  kick([DRUMS + 1], [0, 4, 8, 12, 14, 15]);
  m.melody("power", DRUMS, ["D3:2 -:4 D3:2 -:4 F3:2 G3:2", "A3:3 -:9 A3:2 C4:2"], { g: 0.9 });

  // riff: a subida do tema entre notas abafadas
  const riff = [
    "D3:1 D3:1 A3:2 D3:1 D3:1 D4:2 D3:1 D3:1 E4:2 F4:4",
    "D3:1 D3:1 F3:2 D3:1 D3:1 G3:2 D3:1 D3:1 G#3:2 G3:2 F3:2",
    "D3:1 D3:1 A3:2 D3:1 D3:1 D4:2 D3:1 D3:1 E4:2 F4:4",
    "Bb3:1 Bb3:1 D4:2 C4:1 C4:1 E4:2 A3:2 A3:2 C#4:4",
  ];
  m.melody("power", RIFF, riff, { g: 0.95 });
  m.bassline(
    "bass",
    RIFF,
    ["Dm", "Dm", "Dm", "Bb"],
    [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 0, 2]),
    { g: 0.5 },
  );
  kick(range(RIFF, FIRST), [0, 3, 8, 10, 11]);
  snare(range(RIFF, FIRST), [4, 12]);
  fill(FIRST - 1);

  // tema, parte A: nota por nota, na guitarra solo
  const chug = [
    [0, 0, 2],
    [2, 0, 1],
    [3, 0, 1],
    [4, 0, 2],
    [6, 0, 1],
    [7, 0, 1],
    [8, 0, 2],
    [10, 0, 1],
    [11, 0, 1],
    [12, 0, 1],
    [14, 0, 2],
  ];
  const eighths = [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 0, 2]);
  m.melody("solo", FIRST, LEAD.slice(0, 8), { g: 1.15 });
  m.harmonize("solo", "solo", FIRST + 4, A.slice(4), { g: 0.55 });
  m.bassline("power", FIRST, A, chug, { low: 45, g: 0.55 });
  m.bassline("bass", FIRST, A, eighths, { g: 0.5 });
  kick(range(FIRST, FIRST + 4), [0, 6, 8, 10]);
  kick(range(FIRST + 4, DUEL), [0, 2, 3, 6, 8, 10, 11, 14]);
  snare(range(FIRST, DUEL), [4, 12]);
  fill(FIRST + 3);
  fill(DUEL - 1);

  // duelo: a guitarra provoca em meio compasso e a bateria responde na outra metade
  m.melody("power", DUEL, [
    "D3:1 D3:1 F3:2 G3:2 G#3:2 -:8",
    "D3:1 D3:1 F3:2 G3:2 F3:2 -:8",
    "D3:1 D3:1 F3:2 G3:2 G#3:2 -:8",
    "A3:2 C4:2 C#4:4 A3:4 C#4:4",
  ]);
  m.melody("solo", DUEL, ["-:8 -:8", "-:14 A5:1 C6:1", "D6:8 -:8", "-:4 E5:1 G5:1 A5:1 C#6:1 E6:8"], {
    g: 1,
  });
  kick(range(DUEL, DUEL + 3), [0, 4]);
  drum(DUEL, [8, 9], HIGH, 1.15);
  drum(DUEL, [10, 11], MID, 1.15);
  snare([DUEL], [12, 14]);
  kick([DUEL], [13, 15]);
  snare([DUEL + 1], [8, 9, 11, 12]);
  kick([DUEL + 1], [10, 13]);
  drum(DUEL + 1, [14, 15], LOW, 1.15);
  drum(DUEL + 2, [8, 10, 12], HIGH, 1.15);
  drum(DUEL + 2, [9, 11, 13], LOW, 1.15);
  snare([DUEL + 2], [14, 15]);
  kick([DUEL + 3], [0, 2, 4, 6, 8, 10, 12, 14]);
  snare([DUEL + 3], [4, 8, 10, 12, 13, 14, 15]);

  // tema, parte B: duas guitarras e bumbo dobrado
  m.melody("solo", SECOND, LEAD.slice(8, 16), { g: 1.15 });
  m.harmonize("solo", "solo", SECOND, B, { g: 0.65 });
  m.bassline("power", SECOND, B, chug, { low: 45, g: 0.6 });
  m.bassline("bass", SECOND, B, eighths, { g: 0.5 });
  kick(range(SECOND, SOLO), [0, 2, 3, 6, 7, 8, 10, 11, 14, 15]);
  snare(range(SECOND, SOLO), [4, 12]);
  fill(SECOND + 3);
  fill(SOLO - 1);

  // solo
  m.melody(
    "solo",
    SOLO,
    [
      "D5:1 F5:1 A5:1 D6:1 C6:1 A5:1 F5:1 A5:1 G5:1 F5:1 D5:1 F5:1 A5:2 D6:2",
      "F6:3 E6:1 D6:2 C6:2 A5:1 C6:1 A5:1 G5:1 F5:1 G5:1 F5:1 D5:1",
      "Bb5:1 D6:1 G6:2 F6:1 D6:1 Bb5:1 D6:1 C6:1 Bb5:1 G5:1 Bb5:1 D6:4",
      "C#6:1 E6:1 A5:1 C#6:1 E6:1 G6:1 E6:1 C#6:1 A6:4 G6:2 E6:2",
      "Bb5:2 D6:2 F6:4 C6:2 E6:2 G6:4",
      "A6:12 -:4",
    ],
    { g: 1.2 },
  );
  m.bassline("power", SOLO, ["Dm", "Dm", "Gm", "A"], chug, { low: 45, g: 0.55 });
  m.bassline("bass", SOLO, ["Dm", "Dm", "Gm", "A"], eighths, { g: 0.5 });
  kick(range(SOLO, END), [0, 2, 3, 6, 8, 10, 11, 14]);
  snare(range(SOLO, END), [4, 12]);
  fill(SOLO + 1);

  // subida e virada final, que cai na abertura
  m.melody("power", END, ["Bb3:4 Bb3:4 C4:4 C4:4", "A3:4 A3:4 A3:2 A3:2 C#4:2 -:2"]);
  m.melody("bass", END, ["Bb2:8 C3:8", "A2:12 -:4"], { g: 0.5 });
  kick([END], [0, 4, 8, 12]);
  snare([END], [2, 6, 10, 14, 15]);
  kick([END + 1], [0, 2, 4, 6, 8, 10, 12, 14]);
  snare([END + 1], [0, 1, 2, 3, 4, 5], 0.9);
  drum(END + 1, [6, 7, 8], HIGH, 1.2);
  drum(END + 1, [9, 10, 11], MID, 1.2);
  drum(END + 1, [12, 13, 14, 15], LOW, 1.2);

  // pratos
  const hats = [...range(RIFF, SECOND - 1), ...range(SOLO, END)].filter((bar) => bar < DUEL || bar >= SOLO);
  m.beat("hat", hats, [0, 2, 4, 6, 8, 10, 12, 14], { d: 1 });
  m.beat("shaker", hats, [0, 4, 8, 12], { g: 1.4 });
  m.beat("ride", range(SECOND, SOLO), [0, 2, 4, 6, 8, 10, 12, 14], { g: 1.6 });
  m.beat(
    "crash",
    [DRUMS, RIFF, RIFF + 2, FIRST, FIRST + 4, DUEL, SECOND, SECOND + 2, SECOND + 4, SECOND + 6],
    [0],
  );
  m.beat("crash", [SOLO, SOLO + 2, END, END + 1], [0], { g: 1.5 });
  m.beat("crash", [DUEL + 3], [0, 8], { g: 1.5 });
  m.put((DUEL - 2) * BAR, { v: "crowd", d: 32 });
  m.put(END * BAR, { v: "crowd", d: 32 });
  m.rally();
  return finish(m);
}

// KAISER: orquestra de cinema. O motivo chega devagar nos metais, sobre cordas que não param; na parte B ele toma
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

// JOSÉLIO, fase 2: a batalha. Por baixo de tudo corre um riff grave que não descansa, cheio de notas "erradas" (meio
// tom e trítono), e a batida nunca para. Por cima, o tema original inteiro, nota por nota, duas vezes: a primeira
// no tom dele, a segunda um tom acima e com tudo. Entre as duas, o final do tema vira ameaça.
function joselio() {
  const OPENING = 0; // o riff e o motivo, ao longe
  const FIRST = 4; // tema completo
  const THREAT = 20; // o pianinho do tema, cercado
  const RISE = 24; // sobe para o novo tom
  const SECOND = 28; // tema completo, um tom acima
  const END = 44; // volta para a abertura
  const m = sheet(48, { bpm: 160, gain: 0.85 });
  const theme = LEAD.slice(0, 16);
  const harmony = HARMONY.slice(0, 16);
  const C = HARMONY.slice(16);
  const even = range(0, 16).filter((s) => s % 2 === 0);
  const RIFF = [
    "D3:1 D3:1 D3:2 Eb3:1 D3:1 D3:2 D3:1 D3:1 G#3:2 G3:2 Eb3:2",
    "D3:1 D3:1 D3:2 Eb3:1 D3:1 D3:2 F3:2 Eb3:2 D3:2 C#3:2",
  ];
  // os mesmos passos do baixo do tema, agora em guitarra pesada, com notas abafadas no meio
  const original = [
    [0, 0, 2],
    [2, 0, 1],
    [3, 0, 2],
    [5, 0, 1],
    [6, 12, 2],
    [8, 0, 2],
    [10, 0, 1],
    [11, 7, 2],
    [13, 0, 1],
    [14, 12, 2],
  ];
  const gallop = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].map((s) => [s, 0, 1]);
  const riff = (from, bars, { up = 0, g = 1 } = {}) => {
    const lines = range(0, bars).map((i) => RIFF[i % 2]);
    m.melody("power", from, lines, { up: up - 12, g });
    m.melody("bass", from, lines, { up: up - 12, g: 1.2 * g });
  };
  const kick = (bars, places, g = 1) => {
    m.beat("kick", bars, places, { g: 0.75 * g });
    m.beat("stomp", bars, places, { g });
  };
  const snare = (bars, places, g = 1) => {
    m.beat("snare", bars, places);
    m.beat("smack", bars, places, { g });
  };
  const fill = (bar) => {
    snare([bar], [8, 9, 10], 0.8);
    m.beat("drum", [bar], [11, 12], { n: 230, p: -0.4, g: 1.2 });
    m.beat("drum", [bar], [13, 14], { n: 165, g: 1.2 });
    m.beat("drum", [bar], [15], { n: 115, p: 0.4, g: 1.3 });
  };
  // violinos nervosos: duas notas vizinhas, brigando sem parar
  const shiver = (from, notes, g) =>
    notes.forEach((name, i) => {
      for (let s = 0; s < BAR; s++)
        m.put((from + i) * BAR + s, {
          v: "strings",
          n: midi(name) + (s % 2),
          d: 1,
          g: g * (0.8 + (0.2 * s) / BAR),
        });
    });
  const roll = (from, bars) => {
    for (let s = 0; s < bars * BAR; s++)
      m.put(from * BAR + s, { v: "taiko", g: 0.2 + (0.7 * s) / (bars * BAR), p: s % 2 ? 0.3 : -0.3 });
    m.put(from * BAR, { v: "riser", d: bars * BAR });
  };
  const impact = (bar, n) => {
    m.put(bar * BAR, { v: "boom" });
    m.put(bar * BAR, { v: "crash", g: 1.5 });
    m.put(bar * BAR, { v: "bell", n: midi(n) });
  };

  // abertura: já em movimento; o órgão chama o motivo do tema, lá do fundo
  riff(OPENING, 4);
  impact(OPENING, "D4");
  m.melody("organ", OPENING, ["A3:6 D4:6 E4:4", "F4:12 E4:4", "A3:6 D4:6 E4:4", "G#4:8 A4:8"], { g: 0.75 });
  m.melody("choir", OPENING, ["A4:6 D5:6 E5:4", "F5:12 E5:4", "A4:6 D5:6 E5:4", "G#5:8 A5:8"], { g: 0.9 });
  shiver(OPENING, ["D6", "D6", "D6", "G#6"], 0.16);
  m.put((OPENING + 2) * BAR, { v: "bell", n: midi("D4"), g: 0.8 });
  kick(range(OPENING, OPENING + 3), [0, 2, 4, 6, 8, 10, 12, 14], 0.8);
  m.beat("taiko", range(OPENING, OPENING + 3), [0, 3, 8, 11], { g: 0.7 });
  snare([OPENING + 2], [4, 12], 0.8);
  kick([OPENING + 3], [0, 2, 4, 6, 8, 10, 12, 14]);
  snare([OPENING + 3], [4, 8, 10, 12, 13, 14, 15]);

  // tema, primeira volta
  const sing = (from, up, big) => {
    m.melody("lead", from, theme, { up, g: big ? 1.7 : 1.5 });
    m.melody("solo", from, theme, { up: up - 12, g: big ? 0.6 : 0.45 }); // a guitarra dobra uma oitava abaixo
    m.harmonize("brass", "lead", big ? from : from + 8, big ? harmony : harmony.slice(8), { up, g: 0.5 });
    m.chords("choir", from, harmony, [0], { d: 16, up: 12 + up, g: big ? 0.42 : 0.3 });
    m.chords("organ", from, harmony, [0], { d: 16, up: up - 12, g: big ? 0.2 : 0.14 });
    m.chords("stab", from, harmony, [0, 6, 10], { up: 12 + up, d: 1 });
    m.bassline("power", from, harmony.slice(0, 8), original, { low: 38, up, g: 0.75 });
    m.bassline("power", from + 8, harmony.slice(8), gallop, { low: 38, up, g: 0.85 });
    m.bassline("bass", from, harmony, gallop, { low: 38, up, g: 1.25 });
    impact(from, up ? "E4" : "D4");
    impact(from + 8, up ? "E4" : "D4");
    const all = range(from, from + 16);
    kick(all, [0, 6, 8, 10]); // o bumbo do tema
    kick(big ? all : range(from + 8, from + 16), [2, 3, 11, 14], 0.8); // e o dobrado
    snare(all, [4, 12], 1.2);
    m.beat("hat", all, even, { d: 1 });
    if (big) m.beat("ride", all, [0, 4, 8, 12], { g: 1.6 });
    m.beat("taiko", all, [0], { g: 0.8 });
    m.beat("crash", [from + 4, from + 12], [0], { g: 1.3 });
    for (const bar of [3, 7, 11, 15]) fill(from + bar);
  };
  sing(FIRST, 0, false);

  // ameaça: o final do tema original, com o baixo preso em meio tom e a batida quebrada, mas sem parar
  m.arpeggio("arp", THREAT, C, { grow: true, g: 2.6 });
  m.melody(
    "power",
    THREAT,
    [
      "D3:2 -:4 Eb3:2 D3:1 D3:1 -:4 C#3:2",
      "D3:2 -:4 Eb3:2 D3:1 D3:1 -:2 F3:2 Eb3:2",
      "G3:2 -:4 G#3:2 G3:1 G3:1 -:4 F#3:2",
      "A3:2 -:4 Bb3:2 A3:1 A3:1 G#3:2 G3:2 C#3:2",
    ],
    { up: -12, g: 0.6 },
  );
  m.bassline(
    "bass",
    THREAT,
    C,
    even.map((s) => [s, 0, 2]),
    { g: 0.85 },
  );
  m.melody("strings", THREAT, ["A5:16", "Bb5:16", "D6:16", "C#6:8 E6:8"], { g: 0.5 });
  impact(THREAT, "D4");
  m.beat("bell", [THREAT + 1, THREAT + 2, THREAT + 3], [0], { n: midi("D4"), g: 0.7 });
  kick(range(THREAT, RISE), [0, 3, 6, 8, 10, 14]);
  snare(range(THREAT, RISE), [12], 1.1);
  m.beat("taiko", range(THREAT, RISE), [0, 6, 8, 9], { g: 0.7 });
  m.beat("hat", range(THREAT, RISE), even, { d: 1 });

  // sobe de meio em meio tom até o acorde que leva ao novo tom
  range(0, 2).forEach((i) => {
    riff(RISE + i, 1, { up: i });
    m.melody("lead", RISE + i, ["A4:3 D5:3 E5:2 F5:4 E5:2 D5:2"], { up: i, g: 1.4 });
  });
  m.melody("lead", RISE + 2, ["F#5:3 A5:3 B5:2 D#6:4 B5:2 A5:2", "F#5:2 A5:2 B5:2 D#6:2 F#6:8"], { g: 1.5 });
  m.harmonize("brass", "lead", RISE, ["Dm", "D#m", "B", "B"], { g: 0.5 });
  m.bassline("power", RISE + 2, ["B", "B"], gallop, { low: 38, g: 0.9 });
  m.bassline("bass", RISE + 2, ["B", "B"], gallop, { low: 35, g: 1.25 });
  m.chords("choir", RISE, ["Dm", "D#m", "B", "B"], [0], { d: 16, up: 12, g: 0.4 });
  shiver(RISE, ["D6", "D#6", "F#6", "A6"], 0.14);
  kick(range(RISE, SECOND), even);
  snare([RISE, RISE + 1], [4, 12], 1.2);
  snare([RISE + 2], [0, 4, 8, 10, 12, 14]);
  snare([RISE + 3], range(0, 16), 0.9);
  m.beat("crash", [RISE, RISE + 1, RISE + 2], [0], { g: 1.3 });
  roll(RISE + 2, 2);

  // tema, segunda volta: um tom acima, com violinos por cima
  sing(SECOND, 2, true);
  m.melody(
    "strings",
    SECOND,
    [
      "D6:16",
      "C6:8 A5:8",
      "Bb5:8 D6:8",
      "C6:8 E6:8",
      "F6:8 E6:4 D6:4",
      "C6:8 F6:8",
      "D6:16",
      "C#6:8 E6:8",
      "F6:8 D6:8",
      "E6:8 G6:8",
      "F6:8 A6:8",
      "F6:8 D6:8",
      "F6:8 D6:8",
      "E6:8 G6:8",
      "A6:8 F6:8",
      "E6:4 G6:4 A6:8",
    ],
    { up: 2, g: 0.33 },
  );

  // fim que não é fim: o tema tenta fechar, tropeça no trítono e cai de volta no riff
  const last = ["Bb", "Gm", "A", "A"];
  m.melody(
    "lead",
    END,
    [
      "Bb5:3 A5:3 F5:2 D6:4 Bb5:4",
      "G5:3 Bb5:3 D6:2 G6:8",
      "E6:3 C#6:3 A5:2 G6:4 E6:2 C#6:2",
      "A6:2 G6:2 E6:2 C#6:2 Bb5:2 G5:2 E5:2 C#5:2",
    ],
    { g: 1.7 },
  );
  m.harmonize("brass", "lead", END, last, { g: 0.55 });
  m.chords("choir", END, last, [0], { d: 16, up: 12, g: 0.42 });
  m.chords("organ", END, last, [0], { d: 16, up: -12, g: 0.2 });
  m.chords("stab", END, last, [0, 3, 6, 10, 13], { up: 12, d: 1 });
  m.bassline("power", END, last, gallop, { low: 38, g: 0.9 });
  m.bassline("bass", END, last, gallop, { low: 38, g: 1.25 });
  impact(END, "D4");
  m.beat("crash", [END + 1, END + 2, END + 3], [0], { g: 1.3 });
  kick(range(END, END + 4), [0, 2, 3, 6, 8, 10, 11, 14]);
  snare(range(END, END + 3), [4, 12], 1.2);
  snare([END + 3], [4, 6, 8, 10, 11, 12, 13, 14, 15]);
  m.beat("hat", range(END, END + 4), even, { d: 1 });
  fill(END + 1);
  roll(END + 2, 2);

  for (const bar of [2, 10, 18, 26, 34, 42, 46]) m.put(bar * BAR, { v: "crowd", d: 32 });
  m.rally();
  return finish(m);
}

// CAMPEÃO: missão cumprida. Uma balada lenta em compasso de seis (12 passos), com piano, coro e guitarras.
// O motivo do tema, que a campanha inteira subiu em tom menor (A, D, E, F), chega enfim em maior (A, D, E, F#).
// Os 4 primeiros compassos acompanham o troféu subindo; o refrão explode junto com o flash (ver T, em
// champion-scene.js). No verso, a melodia do tema volta em menor, como lembrança do caminho, e o último refrão
// vem um tom acima.
export const CHAMPION_INTRO = 4; // compassos antes do refrão
function campeao() {
  const FIRST = CHAMPION_INTRO;
  const VERSE = 20;
  const SECOND = 36;
  const BACK = 52;
  const m = sheet(56, { bar: 12, bpm: 105, gain: 0.9, loop: FIRST * 12 });
  const chorus = "D Bm G A D F#m G A Bm F#m G D Em Bb C D".split(" ");
  const verse = "Dm Dm Bb C Dm F Gm A Bb C F Dm Bb C B B".split(" ");
  const tune = [
    "F#5:8 E5:2 D5:2",
    "F#5:4 D5:2 B4:6",
    "B4:2 D5:2 E5:2 G5:6",
    "E5:6 A4:2 D5:2 E5:2",
    "F#5:8 E5:2 D5:2",
    "A5:6 F#5:2 E5:2 C#5:2",
    "D5:4 B4:2 G5:4 F#5:2",
    "E5:6 A4:2 D5:2 E5:2",
    "F#5:4 F#5:2 B5:6",
    "A5:4 F#5:2 C#5:6",
    "D5:2 E5:2 F#5:2 G5:4 A5:2",
    "F#5:6 D5:2 E5:2 F#5:2",
    "G5:4 F#5:2 E5:4 B4:2",
    "D5:4 F5:2 Bb5:6",
    "C6:4 Bb5:2 G5:4 E5:2",
    "D6:10 -:2",
  ];
  // piano: a mão esquerda no baixo e a direita dedilhando o acorde em seis
  const piano = (from, names, { up = 0, g = 1 } = {}) => {
    m.bassline("piano", from, names, [[0, 0, 10]], { low: 38, up, g: g * 0.6 });
    names.forEach((name, i) => {
      const [low, mid, high] = chordNotes(name).map((n) => n + up);
      [low, mid, high, low + 12, high, mid].forEach((n, k) =>
        m.put((from + i) * 12 + k * 2, { v: "piano", n: n + 12, d: 3, g: g * (k ? 0.55 : 0.75), p: 0.25 }),
      );
    });
  };
  const drums = (from, to) => {
    const bars = range(from, to);
    m.beat("kick", bars, [0, 4], { g: 0.75 });
    m.beat("snare", bars, [6]);
    m.beat("clap", bars, [6], { g: 0.5 });
    m.beat("hat", bars, [0, 2, 4, 6, 8, 10], { d: 1 });
  };
  const fill = (bar) =>
    [6, 8, 9, 10, 11].forEach((s) => m.put(bar * 12 + s, { v: "taiko", g: 0.5 + s / 22 }));

  // o troféu sobe
  const rising = ["Dm", "Bb", "C", "A"];
  piano(0, rising, { g: 0.9 });
  m.melody("strings", 0, ["A4:6 D5:6", "F5:12", "E5:6 G5:6", "A5:6 A4:2 D5:2 E5:2"], { g: 0.9 });
  m.chords("choir", 0, rising, [0], { d: 12, up: 12, g: 0.5 });
  m.beat("kick", [0, 1], [0, 2], { g: 0.9 }); // coração
  range(0, 24).forEach((s) =>
    m.put(24 + s, { v: "taiko", g: 0.15 + (0.75 * s) / 24, p: s % 2 ? 0.3 : -0.3 }),
  );
  m.put(24, { v: "riser", d: 24 });
  m.put(0, { v: "crowd", d: 46 });

  // refrão
  const sing = (from, up, big) => {
    m.melody("brass", from, tune, { up, g: big ? 1.05 : 1.1 });
    m.melody("choir", from, tune, { up, g: 1.6 });
    m.melody("guitar", from, tune, { up, g: big ? 1.1 : 0.6 });
    m.harmonize("choir", "brass", from, chorus, { up, g: 0.8 });
    m.harmonize("guitar", "brass", from, chorus, { up, g: big ? 0.45 : 0.25 });
    m.chords("choir", from, chorus, [0], { d: 12, up: 12 + up, g: big ? 0.28 : 0.2 });
    m.bassline("power", from, chorus, [[0, 0, 10]], { low: 45, up, g: big ? 0.38 : 0.25 });
    m.bassline(
      "bass",
      from,
      chorus,
      [
        [0, 0, 5],
        [6, 0, 4],
        [10, 0, 2],
      ],
      { up, g: 0.55 },
    );
    piano(from, chorus, { up, g: 0.6 });
    drums(from, from + 16);
    for (const bar of [3, 7, 11, 15]) fill(from + bar);
    m.beat("crash", [from, from + 8], [0]);
    m.beat("boom", [from], [0], { g: 0.7 });
    for (const bar of [from + 6, from + 14]) m.put(bar * 12, { v: "crowd", d: 24 });
  };
  sing(FIRST, 0, false);

  // verso: o caminho até aqui
  piano(VERSE, verse);
  m.melody(
    "strings",
    VERSE,
    [
      "A4:2 D5:4 E5:2 F5:4",
      "E5:2 D5:2 C5:2 D5:2 A4:4",
      "Bb4:2 D5:4 F5:2 G5:4",
      "E5:2 G5:4 C5:2 E5:4",
      "A5:4 G5:2 F5:2 E5:2 D5:2",
      "C5:2 F5:4 A5:4 G5:2",
      "Bb5:4 A5:2 G5:4 D5:2",
      "A4:2 C#5:2 E5:2 A5:6",
      "D5:4 D5:2 F5:4 D5:2",
      "E5:4 E5:2 G5:4 E5:2",
      "F5:4 A5:2 C6:6",
      "A5:6 F5:6",
      "D5:4 F5:2 Bb5:4 A5:2",
      "G5:4 C6:2 E6:6",
      "D#6:6 B5:6",
      "F#5:6 B4:2 E5:2 F#5:2",
    ],
    { g: 1.3 },
  );
  m.chords("choir", VERSE + 8, verse.slice(8), [0], { d: 12, up: 12, g: 0.6 });
  m.bassline("bass", VERSE + 4, verse.slice(4), [[0, 0, 10]], { g: 0.5 });
  m.beat("hat", range(VERSE + 4, VERSE + 8), [0, 6], { d: 2 });
  drums(VERSE + 8, VERSE + 14);
  range(0, 24).forEach((s) => m.put((SECOND - 2) * 12 + s, { v: "taiko", g: 0.2 + (0.7 * s) / 24 }));
  m.put((SECOND - 2) * 12, { v: "riser", d: 24 });

  // último refrão, com órgão e as guitarras na frente, e a volta ao primeiro
  sing(SECOND, 2, true);
  m.chords("organ", SECOND, chorus, [0], { d: 12, up: 2, g: 0.18 });
  const back = ["G", "Em", "Bb", "A"];
  m.melody("guitar", BACK, ["B5:4 A5:2 G5:6", "G5:4 F#5:2 E5:6", "F5:4 G5:2 Bb5:6", "A5:6 A4:2 D5:2 E5:2"], {
    g: 1.2,
  });
  m.chords("choir", BACK, back, [0], { d: 12, up: 12, g: 0.7 });
  m.bassline("bass", BACK, back, [[0, 0, 10]], { g: 0.55 });
  piano(BACK, back);
  drums(BACK, BACK + 3);
  fill(BACK + 3);
  return finish(m);
}

// JOSÉLIO, fase 1: a sombra. O tema original inteiro, nota por nota, uma oitava abaixo e mais lento, preso a um grave
// que não sai do lugar. É só a introdução: cresce, promete e nunca explode. Quem explode é a música da fase 2.
function sombra() {
  const MIST = 0; // névoa: o motivo aos pedaços, sem resposta
  const CREEP = 4; // primeira parte do tema
  const WHISPER = 12; // o pianinho do tema, torto
  const PROWL = 16; // segunda parte do tema, com passos mais pesados
  const GATHER = 24; // sobe de meio em meio tom e para na beira
  const m = sheet(32, { bpm: 124, gain: 1.05 });
  const even = range(0, 16).filter((s) => s % 2 === 0);
  const theme = LEAD.slice(0, 16);
  const harmony = HARMONY.slice(0, 16);
  // o grave rasteja em volta do ré: meio tom acima, meio tom abaixo, trítono
  const CRAWL = [
    "D3:2 D3:1 D3:1 -:2 D3:2 Eb3:2 D3:2 -:2 C#3:2",
    "D3:2 D3:1 D3:1 -:2 D3:2 G#3:2 G3:2 Eb3:2 C#3:2",
  ];
  const crawl = (from, bars, g) =>
    m.melody(
      "bass",
      from,
      range(0, bars).map((i) => CRAWL[i % 2]),
      { up: -12, g },
    );
  const drone = (from, names, g) => m.chords("organ", from, names, [0], { d: 16, up: -12, g });
  // violinos: duas notas vizinhas brigando, baixinho
  const shiver = (from, notes, g) =>
    notes.forEach((name, i) => {
      for (let s = 0; s < BAR; s++)
        m.put((from + i) * BAR + s, { v: "strings", n: midi(name) + (s % 2), d: 1, g: g * (0.6 + s / 40) });
    });

  // névoa: coração, sino e o motivo que não se completa
  drone(MIST, ["Dm", "Dm", "Dm", "Dm"], 0.4);
  m.melody("solo", MIST, ["-:16", "A3:6 D4:6 E4:4", "F4:10 -:6", "A3:6 D4:4 G#4:6"], { g: 0.5 });
  m.melody("choir", MIST, ["D4:16", "D4:16", "D4:8 C#4:8", "D4:8 D#4:8"], { g: 0.8 });
  m.beat("kick", range(MIST, CREEP), [0, 2, 8, 10], { g: 1.3 });
  m.beat("bell", [MIST, MIST + 2], [0], { n: midi("D4"), g: 0.8 });
  m.put(MIST * BAR, { v: "boom", g: 0.7 });
  shiver(MIST + 1, ["D6", "D6", "G#5"], 0.09);
  crawl(MIST + 2, 2, 0.7);

  // o tema, na guitarra e nas cordas, lá embaixo
  const sing = (from, lines, chords, g) => {
    m.melody("solo", from, lines, { up: -12, g: 0.72 * g });
    m.melody("strings", from, lines, { up: -12, g: 0.6 * g });
    m.chords("choir", from, chords, [0], { d: 16, g: 0.42 * g });
    crawl(from, lines.length, 0.95);
  };
  sing(CREEP, theme.slice(0, 8), harmony.slice(0, 8), 1);
  m.beat("kick", range(CREEP, WHISPER), [0, 6, 8]);
  m.beat("stomp", range(CREEP, WHISPER), [0, 8], { g: 0.6 });
  m.beat("smack", range(CREEP, WHISPER), [12], { g: 0.45 });
  m.beat("hat", range(CREEP, WHISPER), even, { d: 1 });
  m.beat("taiko", [CREEP + 3, CREEP + 7], [10, 12, 14], { g: 0.6 });
  m.beat("bell", [CREEP, CREEP + 4], [0], { n: midi("D4"), g: 0.7 });

  // o pianinho do final do tema, com uma nota errada por compasso
  m.arpeggio("piano", WHISPER, HARMONY.slice(16), { g: 0.62 });
  drone(WHISPER, ["Dm", "Dm", "Gm", "A"], 0.32);
  m.melody("choir", WHISPER, ["A4:16", "G#4:16", "Bb4:16", "C#5:8 E5:8"], { g: 0.7 });
  m.beat("kick", range(WHISPER, PROWL), [0, 2, 8, 10], { g: 1.2 });
  m.beat("taiko", [WHISPER + 3], [0, 4, 8, 10, 12, 13, 14, 15], { g: 0.6 });
  m.put((WHISPER + 2) * BAR, { v: "riser", d: 32 });

  // segunda parte do tema: a guitarra pesada entra por baixo, só nos tempos fortes
  sing(PROWL, theme.slice(8), harmony.slice(8), 1.15);
  m.bassline(
    "power",
    PROWL,
    harmony.slice(8),
    [
      [0, 0, 5],
      [10, 0, 1],
      [12, 0, 3],
    ],
    { low: 38, g: 0.55 },
  );
  m.beat("kick", range(PROWL, GATHER), [0, 6, 8, 10]);
  m.beat("stomp", range(PROWL, GATHER), [0, 8], { g: 0.8 });
  m.beat("smack", range(PROWL, GATHER), [4, 12], { g: 0.6 });
  m.beat("hat", range(PROWL, GATHER), even, { d: 1 });
  m.beat("taiko", range(PROWL, GATHER), [0, 3, 11], { g: 0.5 });
  m.beat("crash", [PROWL, PROWL + 4], [0]);
  m.put(PROWL * BAR, { v: "boom", g: 0.8 });

  // a beira do abismo: o motivo sobe, os tambores crescem, e tudo para antes de estourar
  const climb = "A4:3 D5:3 E5:2 F5:4 E5:2 D5:2";
  range(0, 5).forEach((i) => {
    const g = 0.75 + i * 0.09;
    m.melody("solo", GATHER + i, [climb], { up: i - 12, g });
    m.melody("strings", GATHER + i, [climb], { up: i, g: 0.3 + i * 0.05 });
    m.melody("power", GATHER + i, ["D3:4 D3:1 D3:1 Eb3:2 D3:4 G#3:2 G3:2"], {
      up: i - 12,
      g: 0.5 + i * 0.05,
    });
  });
  m.melody("solo", GATHER + 5, ["E5:3 G5:3 Bb5:2 C#6:8", "Bb5:4 G5:4 E5:4 C#5:4", "A4:4 -:12"], {
    up: -12,
    g: 1.1,
  });
  m.melody("strings", GATHER + 5, ["C#6:16", "Bb5:8 G5:8", "A5:4 -:12"], { g: 0.4 });
  m.bassline(
    "bass",
    GATHER,
    ["D", "D#", "E", "F", "F#"],
    even.map((s) => [s, 0, 2]),
    { low: 38, g: 0.95 },
  );
  m.bassline(
    "power",
    GATHER + 5,
    ["A", "A"],
    [
      [0, 0, 6],
      [8, 0, 6],
    ],
    { low: 33, g: 0.7 },
  );
  m.bassline("bass", GATHER + 5, ["A", "A", "A"], [[0, 0, 8]], { low: 33 });
  m.chords("choir", GATHER, ["Dm", "D#m", "Em", "Fm", "F#m", "A", "A"], [0], { d: 16, g: 0.5 });
  m.beat("kick", range(GATHER, GATHER + 7), [0, 4, 8, 12]);
  m.beat("stomp", range(GATHER, GATHER + 7), [0, 8], { g: 0.8 });
  m.beat("smack", range(GATHER, GATHER + 5), [4, 12], { g: 0.6 });
  m.beat("hat", range(GATHER, GATHER + 7), even, { d: 1 });
  for (let s = 0; s < 2 * BAR; s++)
    m.put((GATHER + 5) * BAR + s, { v: "taiko", g: 0.2 + s / 45, p: s % 2 ? 0.3 : -0.3 });
  m.put((GATHER + 5) * BAR, { v: "riser", d: 32 });
  m.put((GATHER + 7) * BAR, { v: "boom" });
  m.put((GATHER + 7) * BAR, { v: "bell", n: midi("D4") });
  m.beat("kick", [GATHER + 7], [8, 10], { g: 1.3 });
  return finish(m);
}

// JOSÉLIO, fase 3: a queda. O mesmo tema, agora como despedida: começa sozinho no piano, tenta se levantar, cai, e
// volta inteiro um tom acima, com a guitarra chorando e a orquestra toda. No fim, o motivo que sempre subiu desce.
// Dura o que duram os sete pontos da fase (pace, em config.js), e toca uma vez só.
function queda() {
  const RUIN = 0; // o golpe e o silêncio
  const ALONE = 2; // tema no piano
  const RISE_UP = 10; // ele tenta se levantar
  const BREAK = 18; // o pianinho do tema despenca
  const GRIEF = 22; // tema inteiro, um tom acima
  const FAREWELL = 30; // o motivo ao contrário
  const m = sheet(34, { bpm: 100, gain: 1 });
  m.once = true;
  const theme = LEAD.slice(0, 16);
  const harmony = HARMONY.slice(0, 16);
  const even = range(0, 16).filter((s) => s % 2 === 0);
  // piano: baixo e acorde quebrado
  const keys = (from, chords, { up = 0, g = 1 } = {}) => {
    m.bassline(
      "piano",
      from,
      chords,
      [
        [0, 0, 8],
        [8, 7, 8],
      ],
      { low: 38, up, g: 0.75 * g },
    );
    chords.forEach((name, i) => {
      const n = chordNotes(name);
      [0, 1, 2, 1, 0, 1, 2, 1].forEach((k, j) =>
        m.put((from + i) * BAR + j * 2, {
          v: "piano",
          n: n[k] + up,
          d: 2,
          g: 0.42 * g,
          p: j % 2 ? 0.3 : -0.3,
        }),
      );
    });
  };
  const toll = (bar, n, g = 0.9) => m.put(bar * BAR, { v: "bell", n: midi(n), g });

  // o golpe: um tombo e um fio de violino descendo
  m.put(RUIN * BAR, { v: "boom", g: 1.2 });
  m.put(RUIN * BAR, { v: "crash", g: 1.4 });
  toll(RUIN, "D4", 1.2);
  m.chords("organ", RUIN, ["Dm"], [0], { d: 16, up: -12, g: 0.5 });
  m.melody("strings", RUIN, ["A5:6 G5:4 F5:6", "E5:8 C#5:4 A4:4"], { g: 0.7 });
  m.melody("choir", RUIN, ["D5:16", "C#5:16"], { g: 0.8 });
  m.beat("kick", [RUIN + 1], [0, 2, 8, 10], { g: 1.2 });

  // sozinho: o tema no piano; na metade, um violoncelo chora por baixo
  m.melody("piano", ALONE, theme.slice(0, 8), { g: 1.25 });
  keys(ALONE, harmony.slice(0, 8));
  m.melody("strings", ALONE + 4, ["A4:8 F4:8", "A4:8 C5:8", "D5:8 Bb4:8", "C#5:8 E5:8"], {
    up: -12,
    g: 0.85,
  });
  m.chords("choir", ALONE + 4, harmony.slice(4, 8), [0], { d: 16, g: 0.4 });
  m.beat("kick", range(ALONE, ALONE + 6), [0, 2], { g: 1.1 });
  toll(ALONE, "D4", 0.6);
  toll(ALONE + 4, "D4", 0.6);
  for (let s = 0; s < BAR; s++)
    m.put((ALONE + 7) * BAR + s, { v: "taiko", g: 0.15 + s / 26, p: s % 2 ? 0.3 : -0.3 });

  // tenta se levantar: a segunda parte em marcha, com metais; cada frase sobe e perde a força
  m.melody("brass", RISE_UP, theme.slice(8), { g: 0.95 });
  m.melody("solo", RISE_UP, theme.slice(8), { up: -12, g: 0.55 });
  m.chords("choir", RISE_UP, harmony.slice(8), [0], { d: 16, up: 12, g: 0.36 });
  m.bassline(
    "bass",
    RISE_UP,
    harmony.slice(8),
    [
      [0, 0, 3],
      [4, 0, 2],
      [8, 0, 3],
      [12, 0, 2],
      [14, 7, 2],
    ],
    { low: 38 },
  );
  m.bassline(
    "power",
    RISE_UP + 4,
    harmony.slice(12),
    [
      [0, 0, 7],
      [8, 0, 7],
    ],
    { low: 38, g: 0.5 },
  );
  m.beat("taiko", range(RISE_UP, BREAK), [0, 6, 8], { g: 0.7 });
  m.beat("kick", range(RISE_UP, BREAK), [0, 8]);
  m.beat("snare", range(RISE_UP, BREAK), [4, 12]);
  m.beat("smack", range(RISE_UP + 4, BREAK), [4, 12], { g: 0.5 });
  m.beat("snare", [RISE_UP + 3, RISE_UP + 7], [13, 14, 15]);
  m.beat("hat", range(RISE_UP + 4, BREAK), even, { d: 1 });
  m.beat("crash", [RISE_UP, RISE_UP + 4], [0]);
  toll(RISE_UP, "D4", 0.8);

  // cai de novo: o pianinho do tema desce, e a voz desce com ele
  m.arpeggio("piano", BREAK, HARMONY.slice(16), { order: [2, 1, 0], g: 0.7 });
  m.melody("strings", BREAK, ["A5:8 G5:8", "F5:8 E5:8", "D5:8 Bb4:8", "C#5:16"], { g: 0.8 });
  m.melody("choir", BREAK, ["D5:16", "A4:16", "Bb4:16", "A4:8 C#5:8"], { g: 0.7 });
  m.bassline("bass", BREAK, ["D", "C#", "C", "A"], [[0, 0, 15]], { low: 33, g: 0.9 });
  m.put(BREAK * BAR, { v: "boom", g: 0.9 });
  m.beat("kick", range(BREAK, BREAK + 3), [0, 2], { g: 1.2 });
  ["D4", "A4", "G4", "A4"].forEach((n, i) => toll(BREAK + i, n, 0.6));
  for (let s = 0; s < BAR; s++)
    m.put((GRIEF - 1) * BAR + s, { v: "taiko", g: 0.15 + s / 20, p: s % 2 ? 0.3 : -0.3 });
  m.put((GRIEF - 2) * BAR, { v: "riser", d: 32 });

  // o adeus: tudo junto, um tom acima
  m.melody("solo", GRIEF, theme.slice(0, 8), { up: 2, g: 1.15 });
  m.melody("lead", GRIEF, theme.slice(0, 8), { up: 2, g: 0.75 });
  m.harmonize("brass", "lead", GRIEF, harmony.slice(0, 8), { up: 2, g: 0.45 });
  m.melody(
    "strings",
    GRIEF,
    ["D6:16", "C6:8 A5:8", "Bb5:8 D6:8", "C6:8 E6:8", "F6:8 E6:4 D6:4", "C6:8 F6:8", "D6:16", "C#6:8 E6:8"],
    { up: 2, g: 0.45 },
  );
  m.chords("choir", GRIEF, harmony.slice(0, 8), [0], { d: 16, up: 14, g: 0.45 });
  m.chords("organ", GRIEF, harmony.slice(0, 8), [0], { d: 16, up: -10, g: 0.2 });
  keys(GRIEF, harmony.slice(0, 8), { up: 2, g: 0.8 });
  m.bassline(
    "bass",
    GRIEF,
    harmony.slice(0, 8),
    [
      [0, 0, 4],
      [6, 0, 2],
      [8, 0, 4],
      [12, 7, 4],
    ],
    { low: 38, up: 2 },
  );
  m.bassline(
    "power",
    GRIEF,
    harmony.slice(0, 8),
    [
      [0, 0, 7],
      [8, 0, 7],
    ],
    { low: 38, up: 2, g: 0.5 },
  );
  m.beat("kick", range(GRIEF, FAREWELL), [0, 6, 8]);
  m.beat("stomp", range(GRIEF, FAREWELL), [0, 8]);
  m.beat("snare", range(GRIEF, FAREWELL), [4, 12]);
  m.beat("smack", range(GRIEF, FAREWELL), [4, 12], { g: 0.9 });
  m.beat("hat", range(GRIEF, FAREWELL), even, { d: 1 });
  m.beat("taiko", range(GRIEF, FAREWELL), [0, 10], { g: 0.7 });
  m.beat("crash", [GRIEF, GRIEF + 2, GRIEF + 4, GRIEF + 6], [0], { g: 1.3 });
  m.beat("drum", [GRIEF + 3, GRIEF + 7], [10, 12], { n: 190, g: 1.2 });
  m.beat("drum", [GRIEF + 3, GRIEF + 7], [13, 14, 15], { n: 120, g: 1.2 });
  m.put(GRIEF * BAR, { v: "boom" });
  toll(GRIEF, "E4");

  // o motivo que sempre subiu (lá, ré, mi, fá) agora desce, cada vez mais só
  m.melody("solo", FAREWELL, ["F5:4 E5:4 D5:6 A4:2", "F5:4 E5:4 D5:8"], { g: 1.05 });
  m.melody("strings", FAREWELL, ["D6:16", "Bb5:16", "G5:8 E5:8", "D5:16"], { g: 0.6 });
  m.melody("piano", FAREWELL + 2, ["Bb4:4 A4:4 G4:4 E4:4", "D4:16"], { g: 1.2 });
  m.melody("choir", FAREWELL, ["A4:16", "Bb4:16", "C#5:16", "A4:16"], { g: 0.9 });
  m.chords("organ", FAREWELL, ["Dm", "Gm", "A", "Dm"], [0], { d: 16, up: -12, g: 0.35 });
  m.bassline("bass", FAREWELL, ["D", "G", "A", "D"], [[0, 0, 15]], { low: 33 });
  m.beat("taiko", [FAREWELL, FAREWELL + 1], [0, 8], { g: 0.9 });
  m.beat("crash", [FAREWELL], [0], { g: 1.2 });
  m.beat("kick", [FAREWELL + 2, FAREWELL + 3], [0, 2], { g: 1.3 });
  range(0, 4).forEach((i) => toll(FAREWELL + i, "D4", 0.9 - i * 0.1));
  return finish(m);
}

// DERROTA: o refrão do campeão, que era em maior, agora em menor e bem devagar: a vitória que não veio. Primeiro só o
// piano; depois, um violoncelo chora junto, e o fim da melodia desce em vez de subir.
function derrota() {
  const ALONE = 2;
  const TOGETHER = 18;
  const m = sheet(34, {
    bar: 12,
    bpm: 78,
    gain: 1.05,
    loop: ALONE * 12,
  });
  const chords = "Dm Bb Gm A Dm F Gm A Bb C Dm Bb Gm Dm A Dm".split(" ");
  const tune = [
    "F5:8 E5:2 D5:2",
    "F5:4 D5:2 Bb4:6",
    "Bb4:2 D5:4 G5:6",
    "E5:6 A4:2 D5:2 E5:2",
    "F5:8 E5:2 D5:2",
    "A5:6 F5:2 E5:2 C5:2",
    "D5:4 Bb4:2 G5:4 F5:2",
    "E5:6 C#5:6",
    "F5:4 E5:2 D5:6",
    "E5:4 D5:2 C5:6",
    "F5:2 E5:2 D5:2 A4:6",
    "D5:4 C5:2 Bb4:6",
    "Bb4:4 A4:2 G4:6",
    "A4:4 F4:2 D4:6",
    "E4:4 G4:2 C#5:6",
    "D5:10 -:2",
  ];
  const piano = (from, g) => {
    m.bassline("piano", from, chords, [[0, 0, 11]], { low: 38, g: 0.8 * g });
    chords.forEach((name, i) => {
      const [low, mid, high] = chordNotes(name);
      [null, mid, high, low + 12, high, mid].forEach(
        (n, k) =>
          n && m.put((from + i) * 12 + k * 2, { v: "piano", n, d: 3, g: 0.42 * g, p: k % 2 ? 0.3 : -0.3 }),
      );
    });
  };

  // a queda: um golpe, e o motivo do tema descendo
  m.put(0, { v: "boom", g: 0.9 });
  m.put(0, { v: "bell", n: midi("D4"), g: 0.8 });
  m.beat("kick", [0, 1], [0, 2], { g: 0.9 });
  m.bassline("piano", 0, ["D", "A"], [[0, 0, 12]], { low: 33, g: 0.9 });
  m.melody("piano", 0, ["F5:4 E5:4 D5:4", "A4:12"], { g: 1.1 });
  m.melody("strings", 0, ["A4:12", "G4:6 E4:6"], { g: 0.5 });

  piano(ALONE, 1);
  m.melody("piano", ALONE, tune, { g: 1.35 });
  m.chords("choir", ALONE + 8, chords.slice(8), [0], { d: 12, g: 0.32 });

  piano(TOGETHER, 0.85);
  m.melody("strings", TOGETHER, tune, { g: 1.05 });
  m.melody("piano", TOGETHER, tune, { g: 0.8 });
  m.harmonize("strings", "strings", TOGETHER, chords, { g: 0.4 });
  m.chords("choir", TOGETHER, chords, [0], { d: 12, g: 0.42 });
  m.bassline("bass", TOGETHER, chords, [[0, 0, 11]], { low: 33, g: 0.6 });
  m.beat("kick", range(TOGETHER, TOGETHER + 14), [0, 2], { g: 0.9 }); // o coração
  m.beat("taiko", [TOGETHER + 7, TOGETHER + 13], [6, 8, 10], { g: 0.45 });
  for (const bar of [ALONE, ALONE + 8, TOGETHER, TOGETHER + 8])
    m.put(bar * 12, { v: "bell", n: midi("D4"), g: 0.5 });

  return finish(m);
}

export const CAMPAIGN_MUSIC = {
  ralezito: ralezito(),
  balaruffas: balaruffas(),
  praieiro: praieiro(),
  negao: negao(),
  "joselio-sombra": sombra(),
  joselio: joselio(),
  "joselio-queda": queda(),
  campeao: campeao(),
  derrota: derrota(),
};
