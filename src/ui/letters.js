// Letras, riscos e barras com a cara da logo, para as telas desenhadas em canvas: campeão e derrota.
import { clamp } from "../utils.js";

export const hash = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
// ----- Letras da logo: 6 por 7, traço de 2 -----
const G = {
  A: "011110 110011 110011 111111 110011 110011 110011",
  B: "111110 110011 110011 111110 110011 110011 111110",
  C: "011111 110000 110000 110000 110000 110000 011111",
  D: "111110 110011 110011 110011 110011 110011 111110",
  E: "111111 110000 110000 111100 110000 110000 111111",
  F: "111111 110000 110000 111100 110000 110000 110000",
  G: "011111 110000 110000 110111 110011 110011 011111",
  H: "110011 110011 110011 111111 110011 110011 110011",
  I: "11 11 11 11 11 11 11",
  J: "000011 000011 000011 000011 110011 110011 011110",
  K: "110011 110011 110110 111100 110110 110011 110011",
  L: "110000 110000 110000 110000 110000 110000 111111",
  M: "11000011 11100111 11111111 11011011 11000011 11000011 11000011",
  N: "1100011 1110011 1111011 1101111 1100111 1100011 1100011",
  O: "011110 110011 110011 110011 110011 110011 011110",
  P: "111110 110011 110011 111110 110000 110000 110000",
  Q: "011110 110011 110011 110011 110011 110110 011011",
  R: "111110 110011 110011 111110 110110 110011 110011",
  S: "011111 110000 110000 011110 000011 000011 111110",
  T: "111111 001100 001100 001100 001100 001100 001100",
  U: "110011 110011 110011 110011 110011 110011 011110",
  V: "110011 110011 110011 110011 110011 011110 001100",
  W: "11000011 11000011 11000011 11011011 11111111 11100111 11000011",
  X: "110011 110011 011110 001100 011110 110011 110011",
  Y: "110011 110011 110011 011110 001100 001100 001100",
  Z: "111111 000011 000110 001100 011000 110000 111111",
  0: "011110 110011 110111 111011 110011 110011 011110",
  1: "0110 1110 0110 0110 0110 0110 1111",
  2: "111110 000011 000011 011110 110000 110000 111111",
  3: "111110 000011 000011 011110 000011 000011 111110",
  4: "110011 110011 110011 111111 000011 000011 000011",
  5: "111111 110000 110000 111110 000011 000011 111110",
  6: "011110 110000 110000 111110 110011 110011 011110",
  7: "111111 000011 000110 000110 001100 001100 001100",
  8: "011110 110011 110011 011110 110011 110011 011110",
  9: "011110 110011 110011 011111 000011 000011 011110",
  ".": "00 00 00 00 00 11 11",
  ",": "00 00 00 00 11 11 01",
  "!": "11 11 11 11 11 00 11",
  "?": "111110 000011 000011 001110 001100 000000 001100",
  "-": "0000 0000 0000 1111 0000 0000 0000",
  _: "111111".padStart(48, "000000 "),
  "'": "11 11 00 00 00 00 00",
  " ": "000 000 000 000 000 000 000",
};
// acentos, em duas linhas acima da letra
const MARK = {
  "\u0301": ["001100", "011000"],
  "\u0300": ["011000", "001100"],
  "\u0302": ["001100", "011110"],
  "\u0303": ["011010", "101100"],
  "\u0308": ["110011", "000000"],
  "\u030a": ["001100", "001100"],
};
function glyphs(text) {
  const out = [];
  for (const c of text.toUpperCase().normalize("NFD")) {
    if (/[\u0300-\u036f]/.test(c)) {
      if (out.length) out.at(-1).marks.push(c);
      continue;
    }
    out.push({ rows: (G[c] ?? "111111 110011 101101 111011 110111 111111 110111").split(" "), marks: [] });
  }
  return out;
}
export const textWidth = (text, s) => glyphs(text).reduce((w, g) => w + (g.rows[0].length + 1) * s, 0) - s;
// Desenha inclinado como na logo: sombra cinza em degrau e contorno preto. y é o topo das letras
function pixels(text, s) {
  const set = [];
  let x = 0;
  const add = (gx, gy) => {
    for (let j = 0; j < s; j++) {
      const yy = gy * s + j,
        sh = Math.floor((7 * s - yy) / 3);
      for (let i = 0; i < s; i++) set.push([gx * s + i + sh, yy]);
    }
  };
  for (const g of glyphs(text)) {
    g.rows.forEach((r, j) => [...r].forEach((k, i) => k === "1" && add(x + i, j)));
    const w = g.rows[0].length;
    for (const m of g.marks) {
      if (m === "\u0327") {
        add(x + 3, 7);
        add(x + 2, 8);
        add(x + 3, 8);
      }
      (MARK[m] ?? []).forEach((r, j) =>
        [...r].forEach((k, i) => k === "1" && add(x + i + Math.round((w - 6) / 2), j - 3)),
      );
    }
    x += w + 1;
  }
  return set;
}
const cache = new Map();
const cached = (t, s) => {
  const k = s + t;
  if (!cache.has(k)) {
    if (cache.size > 80) cache.clear();
    cache.set(k, pixels(t, s));
  }
  return cache.get(k);
};
// tom de cinza, de 0 a 1, ou uma cor pronta
const tone = (v) => {
  if (typeof v === "string") return v;
  const n = Math.round(clamp(v, 0, 1) * 255);
  return `rgb(${n},${n},${n})`;
};
const slant = (yy, h) => Math.floor((h - yy) / 3);

// Ferramentas de desenho presas a um contexto de canvas, em que cada pixel é um quadradinho da grade
export function brush(c) {
  const rect = (x, y, w, h, v) => {
    c.fillStyle = tone(v);
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), h);
  };
  function word(text, x, y, s, { ink = 1, shade = 0.5, edge = true } = {}) {
    const p = cached(text, s);
    x = Math.round(x);
    y = Math.round(y);
    const d = s > 2 ? 3 : s;
    if (edge) {
      c.fillStyle = "#000";
      for (const [a, b] of p) c.fillRect(x + a - s, y + b - s, 2 * s + d + 1, 2 * s + d + 1);
    }
    if (shade) {
      c.fillStyle = tone(shade);
      for (const [a, b] of p) c.fillRect(x + a + 1, y + b + 1, d, d);
    }
    c.fillStyle = tone(ink);
    for (const [a, b] of p) c.fillRect(x + a, y + b, 1, 1);
  }
  // Risco de velocidade com a sombra da logo
  function stripe(x, y, w, h, v = 1) {
    if (w < 1) return;
    rect(x - 1, y - 1, w + 4, h + 4, 0);
    rect(x + 2, y + 2, w, h, v * 0.5);
    rect(x, y, w, h, v);
  }
  // Barra inclinada, com a ponta esquerda desmanchando em riscos
  function bar(x, y, w, h, v, t, seed, tail) {
    for (let j = 0; j < h; j++) {
      const k = Math.floor(j / 3),
        gap = j % 3 === 2 && tail;
      const back = tail ? (3 + hash(seed + k) * 16 + Math.sin(t * 9 + k * 2.1) * 4) * tail : 0;
      const X = x + slant(j, h);
      if (!gap) rect(X - back, y + j, back, 1, v);
      rect(X, y + j, w, 1, v);
    }
  }
  return { rect, word, stripe, bar };
}
