// Lado direito da foto do campeão: título, nome e opções com as letras, a sombra e os riscos da logo.
// Tudo é desenhado num canvas; os botões e o campo do nome ficam transparentes por cima, para clique, teclado e leitor de tela.
import { $, clamp } from "../utils.js";
import { drawBall } from "./title-scene.js";

const hash = (n) => {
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
const textWidth = (text, s) => glyphs(text).reduce((w, g) => w + (g.rows[0].length + 1) * s, 0) - s;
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
const canvas = $("champ-ui");
const c = canvas.getContext("2d");
let uw, uh, u; // largura, altura e tamanho do pixel da grade
let view;
let L = {}; // posição de cada item, na grade
const tone = (v) => {
  const n = Math.round(clamp(v, 0, 1) * 255);
  return `rgb(${n},${n},${n})`;
};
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
const slant = (yy, h) => Math.floor((h - yy) / 3);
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

let hasPhoto = false;
// Refaz as posições: chamada quando a janela, o nome ou a foto mudam
export function layoutMenu(newView, photo) {
  view = newView;
  hasPhoto = photo;
  // a interface usa meio pixel da cena: grade alinhada com a do estádio
  // e encolhe um pouco quando a tela é estreita, para caber tudo
  const heroEnd = view.portrait ? 0 : (view.hero.x + 45) * view.cell;
  u = Math.min(view.cell / 2, (innerWidth - heroEnd) / 242);
  uw = Math.ceil(innerWidth / u);
  uh = Math.ceil(innerHeight / u);
  const cv = canvas;
  cv.width = uw;
  cv.height = uh;
  cv.style.width = uw * u + "px";
  cv.style.height = uh * u + "px";
  const tall = view.portrait,
    hx = heroEnd / u,
    k2 = view.cell / u;
  const left = tall ? 10 : hx + 10,
    right = uw - 6,
    w = right - left;
  const name = $("name").value || "SEU NOME";
  const head = "THE WINNER IS...";
  let hs = textWidth(head, 2) + 6 <= w ? 2 : 1;
  let ns = 4;
  while (ns > 1 && textWidth(name, ns) + ns * 3 > w - (ns > 2 ? 10 : 0)) ns--;
  if (hs === 2 && ns > 3) ns = 3;
  const row = tall ? 25 : 27,
    H = 7 * hs + 7 + 7 * ns + 14 + row + 14 + row + 6 + row;
  const top = tall ? Math.ceil(view.hero.y * k2) + 9 : Math.max(8, Math.round((uh - H) / 2) - 2);
  let y = top;
  L = { wall: hx, step: k2, left, right, w, tall, hs, ns, name, head, row };
  L.head_ = { x: left + (tall ? 0 : 12), y };
  y += 7 * hs + 7 + (/[\u0300-\u036f]/.test(name.normalize("NFD")) ? ns * 2 : 0);
  L.name_ = { x: Math.max(left, right - textWidth(name, ns) - ns * 3 - (tall ? 4 : 10)), y };
  y += 7 * ns + (tall ? 11 : 16);
  L.again = { x: left + 26, y, h: row };
  y += row + (tall ? 5 : 8);
  L.face = { x: left + 26, y, h: row };
  y += row;
  L.note = { x: left + 40, y };
  y += tall ? 12 : 13;
  L.menu = { x: left + 26, y, h: row };
  const put = (id, x, yy, ww, h) =>
    Object.assign($(id).style, {
      left: x * u + "px",
      top: yy * u + "px",
      width: ww * u + "px",
      height: h * u + "px",
    });
  put("name", left, L.name_.y - 4, w, 7 * ns + 9);
  put("c-again", left, L.again.y - 2, uw - left, row + 4);
  const fw = hasPhoto ? textWidth("TROCAR FOTO", 1) + 44 : uw - left;
  put("face-pick", left, L.face.y, fw, row);
  L.zoom = { x: left + fw + 6, y: L.face.y, h: row, w: Math.max(40, w - fw - textWidth("TIRAR", 1) - 30) };
  put("face-zoom", L.zoom.x, L.face.y, L.zoom.w, row);
  L.off = { x: L.zoom.x + L.zoom.w + 8, y: L.face.y, h: row };
  put("face-off", L.off.x, L.face.y, uw - L.off.x, row);
  put("c-home", left, L.menu.y, uw - left, row);
  const n = $("face-msg");
  n.style.left = L.note.x * u + "px";
  n.style.top = (L.note.y - 1) * u + "px";
  n.style.fontSize = clamp(8 * u, 13, 24) + "px";
  $("face-zoom").hidden = $("face-off").hidden = !photo;
  $("face-pick").textContent = photo ? "Trocar foto" : "Colocar meu rosto";
}

// ----- Desenho -----
let active = "c-again",
  ballY = null;
const glow = {}; // quanto cada item está "ligado", de 0 a 1
const slide = (t, at, d = 0.42) => {
  const k = clamp((t - at) / d, 0, 1);
  return 1 - (1 - (1 - k) ** 3 * (1 - k * 1.4));
};
function item(id, label, p, t, at, big, dt) {
  const on = active === id,
    g = (glow[id] = clamp((glow[id] ?? 0) + (on ? dt : -dt) * 7, 0, 1));
  const off = slide(t, at) * (uw - p.x + 40),
    s = big ? 2 : 1;
  const lw = textWidth(label, s),
    x = p.x + off + g * 5,
    ty = p.y + Math.floor((p.h - 7 * s) / 2);
  const end = id === "face-off" || (id === "face-pick" && hasPhoto) ? lw + 13 : uw - x + 12;
  if (g > 0.02) bar(x, p.y + 2, end * g, p.h - 5, 1, t, p.y, id === "face-off" ? 0 : g);
  else if (id !== "face-off") {
    // parado: riscos curtos da logo antes e depois da palavra
    const m = p.y + (p.h >> 1);
    const b = Math.sin(t * 2 + p.y) * 2;
    stripe(x - 12 + b, m - 4, 13, 2);
    stripe(x - 6 - b, m + 1, 8, 2);
    if (!hasPhoto || id !== "face-pick") {
      const r = x + 8 + lw + 9;
      stripe(r + 4, m - 5, uw - r, 2);
      stripe(r + 2 + b, m, (uw - r) * 0.55, 2);
      stripe(r - b, m + 5, (uw - r) * 0.3, 2);
    }
  }
  word(label, x + 8, ty, s, g > 0.5 ? { ink: 0, shade: 0.62, edge: false } : {});
  return { on, x, y: p.y + (p.h >> 1) };
}
// Desenha a interface; t são os segundos desde a entrada. calm: sem os riscos que passam correndo
export function paintMenu(t, dt, calm) {
  c.clearRect(0, 0, uw, uh);
  // sombra em riscos inclinados, no lugar do retângulo
  if (!L.tall) {
    const k0 = 1 - slide(t, 0, 0.5);
    for (let y = 0; y < uh; y += 4) {
      const n = y / 4,
        base = L.left - 14 + (uh - y) / 3 - uh / 6;
      const len = hash(n * 3.1) ** 2 * 46 + Math.sin(t * (1 + hash(n) * 2.2) + n) * 5;
      const wall = L.wall - (y > uh * 0.52 ? 0 : 9 * L.step); // nunca cobre o braço nem a bola
      const x = uw - (uw - Math.max(wall + hash(n) * 7, Math.max(base, L.left - 20) - len)) * k0;
      rect(x, y, uw - x, 4, 0);
      if (!calm && hash(n + 40) > 0.93) {
        const q = (t * (60 + hash(n) * 90) + hash(n) * 900) % (uw * 1.6);
        if (uw - q > x + 6) rect(uw - q, y + 1, 26, 1, 0.3);
      } // riscos passando
    }
  } else rect(0, Math.ceil((view.hero.y + 2) * L.step), uw, uh, 0);
  // THE WINNER IS... entra pela direita, com os riscos até a borda
  const a = slide(t, 0.12) * (uw + 40),
    h = L.head_,
    hw = textWidth(L.head, L.hs),
    wob = Math.sin(t * 3);
  const sx0 = h.x + a + hw + 9;
  stripe(sx0 + 3, h.y + 1, uw - sx0 + a, 2);
  stripe(sx0 + 1 + wob, h.y + 6, (uw - sx0) * 0.7, 2);
  stripe(sx0 - 1 - wob, h.y + 11, (uw - sx0) * 0.42, 2);
  word(L.head, h.x + a, h.y, L.hs);
  // o nome entra pela esquerda, com os riscos vindo de trás
  const b = slide(t, 0.26) * -(L.name_.x + 260),
    n = L.name_,
    nh = 7 * L.ns,
    edgeL = L.tall ? -4 : L.left - 34;
  const empty = !$("name").value;
  [
    [0.18, 1],
    [0.45, 0.62],
    [0.72, 0.34],
  ].forEach(([k, l], i) => {
    const e = n.x + b + Math.floor((nh * (1 - k)) / 3) - 6,
      w = (n.x - edgeL - 4) * l + 6 + Math.sin(t * 4 + i * 2) * 3;
    if (n.x - edgeL > 14) stripe(e - w, n.y + Math.round(nh * k), w, L.ns > 2 ? 3 : 2);
  });
  word(L.name, n.x + b, n.y, L.ns, empty ? { ink: 0.5, shade: 0.25 } : {});
  if (document.activeElement === $("name") && t % 1 < 0.55) {
    const w = empty ? -4 : textWidth(L.name, L.ns) + 3;
    for (let j = 0; j < nh; j++) rect(n.x + w + slant(j, nh), n.y + j, 3, 1, 1);
  }
  // itens
  const items = [
    item("c-again", "JOGAR DE NOVO", L.again, t, 0.45, textWidth("JOGAR DE NOVO", 2) + 44 < uw - L.left, dt),
    item("face-pick", hasPhoto ? "TROCAR FOTO" : "COLOCAR MEU ROSTO", L.face, t, 0.55, false, dt),
    item("c-home", "MENU", L.menu, t, 0.65, false, dt),
  ];
  if (hasPhoto) {
    items.push(item("face-off", "TIRAR", L.off, t, 0, false, dt));
    const z = L.zoom,
      k = ($("face-zoom").value - 100) / 400,
      m = z.y + (z.h >> 1) + 4,
      px = z.x + 7 + k * (z.w - 14);
    stripe(z.x + 4, m - 1, z.w - 8, 2, 0.45);
    stripe(z.x + 4, m - 1, px - z.x - 4, 2);
    word("ZOOM", z.x + 2, z.y + 1, 1, { shade: 0, ink: active === "face-zoom" ? 1 : 0.6 });
    ball(px, m, active === "face-zoom" ? 7 : 5.5, k * 12);
  }
  // a bola marca a opção escolhida e pula de uma para a outra
  const cur = items.find((i) => i.on);
  if (cur && active !== "face-off") {
    ballY = ballY === null ? cur.y : ballY + (cur.y - ballY) * Math.min(1, dt * 16);
    const x = cur.x - 14 + (L.tall ? 2 : 0);
    if (t > 0.8) ball(x, ballY, 8, t * 5);
  }
}
function ball(x, y, r, spin) {
  drawBall((a, b, v) => rect(a, b, 1, 1, v), Math.round(x) + 0.5, Math.round(y) + 0.5, r, spin);
}

// a opção sob o mouse, o dedo ou o foco do teclado é a que a bola marca
for (const id of ["c-again", "face-pick", "c-home", "face-off", "face-zoom"])
  for (const type of ["pointerenter", "focus", "pointerdown"])
    $(id).addEventListener(type, () => (active = id));

export function resetMenu() {
  active = "c-again";
  ballY = null;
}
