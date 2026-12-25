// Partitura do tema de BATE BOLAS (composição original). Cada compasso tem 16 passos.
// Notas: "nome:duração em passos"; "-" é silêncio.

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "C#5" vira o número MIDI 73
export function midi(name) {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(name);
  return NAMES[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0) + 12 * (Number(octave) + 1);
}

const CHORDS = {
  Dm: ["D", "F", "A"],
  Bb: ["Bb", "D", "F"],
  C: ["C", "E", "G"],
  F: ["F", "A", "C"],
  Gm: ["G", "Bb", "D"],
  A: ["A", "C#", "E"],
};

export const LEAD = [
  // A: a entrada em quadra
  "A4:3 D5:3 E5:2 F5:4 E5:2 D5:2",
  "C5:3 D5:3 A4:6 -:2 G4:2",
  "Bb4:3 D5:3 F5:2 G5:4 F5:2 D5:2",
  "E5:3 G5:3 C5:2 E5:6 -:2",
  "A5:4 G5:2 F5:2 E5:3 F5:3 D5:2",
  "C5:3 F5:3 A5:4 G5:2 F5:2 C5:2",
  "Bb5:4 A5:2 G5:2 D5:3 G5:3 Bb4:2",
  "A4:2 C#5:2 E5:2 G5:2 A5:6 -:2",
  // B: a troca de bola, com pergunta e resposta
  "D5:2 -:2 D5:2 F5:2 -:2 D5:2 Bb4:4",
  "E5:2 -:2 E5:2 G5:2 -:2 E5:2 C5:4",
  "F5:3 A5:3 D6:6 C6:2 A5:2",
  "A5:8 -:4 A4:2 C5:2",
  "D5:2 -:2 D5:2 F5:2 -:2 G5:2 F5:4",
  "G5:2 -:2 G5:2 C6:2 -:2 Bb5:2 G5:4",
  "A5:3 F5:3 C5:2 F5:4 A5:4",
  "G5:4 E5:4 C#5:4 A4:4",
  // C: suspense antes do saque; só baixo, arpejo, rebatidas e torcida
  "-:16",
  "-:16",
  "-:16",
  "-:16",
];
export const HARMONY = "Dm Dm Bb C Dm F Gm A Bb C Dm Dm Bb C F A Dm Dm Gm A".split(" ");

export const BAR = 16;
export const LENGTH = LEAD.length * BAR;

// steps[i] = lista de eventos do passo i: { v: voz, n: nota, d: duração, p: lado do som }
export const steps = Array.from({ length: LENGTH }, () => []);
const add = (at, event) => steps[at].push(event);

LEAD.forEach((line, bar) => {
  let at = bar * BAR;
  for (const token of line.split(" ")) {
    const [name, length] = token.split(":");
    if (name !== "-") add(at, { v: "lead", n: midi(name), d: Number(length) });
    at += Number(length);
  }
  if (at !== (bar + 1) * BAR) throw new Error(`Compasso ${bar + 1} do tema não fecha 16 passos`);
});

HARMONY.forEach((name, bar) => {
  const at = bar * BAR;
  const chord = CHORDS[name];
  const quiet = bar >= 16;
  const root = midi(chord[0] + (["A", "G", "Bb"].includes(chord[0]) ? 1 : 2));
  // baixo saltando de oitava
  for (const [s, up, d] of [
    [0, 0, 2],
    [3, 0, 2],
    [6, 12, 1],
    [8, 0, 2],
    [11, 7, 2],
    [14, 12, 1],
  ])
    add(at + s, { v: "bass", n: root + up, d });
  // acordes curtos, como um naipe de metais
  if (!quiet)
    for (const s of [0, 6, 10])
      for (const note of chord) add(at + s, { v: "stab", n: midi(note + 4), d: s ? 1 : 2 });
  else
    for (let s = 0; s < BAR; s++)
      add(at + s, {
        v: "arp",
        n: midi(chord[s % 3] + (4 + (Math.floor(s / 3) % 2))),
        d: 1,
        p: s % 2 ? 0.4 : -0.4,
      });
  // bateria, com virada no fim de cada parte
  const fill = bar % 8 === 7 || bar === 19;
  for (const s of quiet ? [0, 8] : [0, 6, 8, 10]) add(at + s, { v: "kick" });
  if (!quiet) for (const s of [4, 12]) add(at + s, { v: "snare" });
  if (fill) for (const s of [13, 14, 15]) add(at + s, { v: "snare" });
  for (let s = 0; s < BAR; s += 2) add(at + s, { v: "hat", d: s % 4 === 2 ? 2 : 1 });
  // rebatidas de tênis: a bola vai de um lado para o outro
  add(at + 2, { v: "hit", n: 900, p: -0.8 });
  add(at + 10, { v: "hit", n: 700, p: 0.8 });
  // a torcida cresce antes de o tema voltar
  if (bar === 7 || bar === 18) add(at, { v: "crowd", d: bar === 18 ? 32 : 16 });
});
