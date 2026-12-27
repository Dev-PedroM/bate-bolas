// JOSÉLIO: uma cidadela em ruínas diante das montanhas, debaixo de tempestade. Cada ponto do jogador chama um raio,
// que acerta uma ruína e a derruba pedra por pedra; quando ele vence, cai o resto, e as montanhas junto.
import { GOAL } from "../config.js";
import { hash, makeSheet } from "./scenery-kit.js";

const HOLE = -1; // vazio: deixa ver o que está atrás
const BLOCK_W = 6;
const BLOCK_H = 4;
const HIT = 0.22; // segundos entre o raio e a primeira pedra cair
const GRAVITY = 62;

// ----- As ruínas, cada uma desenhada na sua folha -----
const joints = (s, v = 0.72) => {
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) {
      const i = y * s.w + x;
      const shift = (Math.floor(y / BLOCK_H) % 2) * 3;
      if (s.buf[i] > 0 && (y % BLOCK_H === 3 || (x + shift) % BLOCK_W === 5)) s.buf[i] *= v;
    }
};
// topo roído: come alguns pixels de cada coluna
const gnaw = (s, x0, x1, depth, seed) => {
  for (let x = x0; x < x1; x++) {
    let y = 0;
    while (y < s.h && s.buf[y * s.w + x] < 0) y++;
    s.rect(x, y, 1, Math.floor(hash((x >> 1) + seed) * depth), HOLE);
  }
};

const RUINS = {
  // templo: quatro colunas, a última já quebrada, e meio frontão
  temple(s) {
    for (let i = 0; i < 11; i++) s.rect(17 - Math.round(i * 1.55), 1 + i, Math.round(i * 2.7) + 1, 1, 0.2);
    for (let i = 0; i < 11; i++) s.px(17 - Math.round(i * 1.55), 1 + i, 0.42);
    for (let i = 4; i < 10; i++) s.rect(17 - i, 1 + i, Math.round(i * 1.5), 1, 0.1);
    s.rect(0, 12, 30, 1, 0.42);
    s.rect(0, 13, 29, 3, 0.24);
    for (let x = 2; x < 28; x += 4) s.rect(x, 13, 1, 3, 0.12);
    s.rect(1, 16, 27, 1, 0.34);
    [2, 11, 20, 30].forEach((x, i) => {
      const top = i === 3 ? 31 : 17;
      if (i < 3) s.rect(x - 1, 17, 7, 2, 0.36);
      [0.38, 0.27, 0.32, 0.2, 0.11].forEach((v, k) =>
        s.rect(x + k, top + (i === 3 ? Math.floor(hash(k + 3) * 4) : 2), 1, 30, v),
      );
      for (let y = 24; y < 43; y += 7) s.rect(x, y, 5, 1, 0.13);
    });
    s.rect(0, 43, 37, 2, 0.34);
    s.rect(0, 45, 37, 3, 0.18);
  },
  // torre redonda, com o alto comido pelo tempo
  tower(s) {
    for (let x = 0; x < s.w; x++) {
      const u = x / (s.w - 1);
      s.rect(x, 6, 1, s.h, 0.36 - 0.27 * u + (u < 0.1 ? -0.08 : 0));
    }
    joints(s, 0.7);
    for (let x = 0; x < s.w; x += 5) s.rect(x, 2, 3, 4, 0.34 - x * 0.013);
    s.rect(0, 9, s.w, 1, 0.42);
    s.rect(0, 10, s.w, 1, 0.1);
    gnaw(s, 7, s.w, 14, 40);
    for (const [x, y] of [
      [4, 17],
      [8, 31],
      [4, 44],
    ]) {
      s.rect(x, y, 3, 6, 0.015);
      s.px(x + 1, y - 1, 0.015);
      s.rect(x - 1, y + 6, 5, 1, 0.38);
    }
  },
  // fachada de catedral: rosácea em cima e portal em ponta embaixo, por onde se vê a tempestade
  cathedral(s) {
    const { w, h } = s;
    for (let x = 0; x < w; x++) {
      const roof = Math.round(4 + Math.abs(x - 15) * 0.95);
      s.rect(x, roof, 1, h, 0.21);
      s.px(x, roof, 0.42);
    }
    joints(s, 0.7);
    for (const x of [0, w - 4]) {
      s.rect(x, 14, 4, h, 0.28); // contrafortes
      s.rect(x, 14, 1, h, 0.4);
      s.rect(x + 1, 9, 2, 5, 0.34);
      s.px(x + 1, 8, 0.4);
    }
    gnaw(s, 19, w, 16, 7);
    s.disc(15, 17, 6, 0.38);
    s.disc(15, 17, 5, HOLE);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      if (k !== 1 && k !== 6) s.line(15, 17, 15 + Math.cos(a) * 5, 17 + Math.sin(a) * 5, 0.3);
    }
    s.disc(15, 17, 1, 0.38);
    s.rect(4, 27, w - 8, 1, 0.38);
    s.rect(4, 28, w - 8, 1, 0.1);
    const arch = (cx, top, half, v) => {
      for (let y = top; y < h; y++) {
        const r = Math.min(half, Math.round(Math.sqrt((y - top) * half * 1.1)));
        s.rect(cx - r, y, r * 2 + 1, 1, v);
      }
    };
    arch(15, 32, 8, 0.38);
    arch(15, 34, 6, HOLE);
    s.rect(15, 41, 1, h, 0.26);
  },
  // gigante encapuzado de pedra, apoiado na espada; onde seria o rosto, só o escuro
  statue(s) {
    const { h } = s;
    for (let y = 9; y < h - 8; y++) {
      const r = Math.min(7, 4 + (y - 9) * 0.3);
      for (let x = -Math.round(r); x <= r; x++)
        s.px(8 + x, y, (x + (y >> 3)) % 4 === 0 ? 0.13 : x < -1 ? 0.33 : x < 3 ? 0.24 : 0.16);
    }
    s.disc(8, 6, 4, 0.33);
    s.rect(8, 1, 2, 1, 0.3);
    s.rect(6, 5, 5, 5, 0.015);
    s.rect(7, 4, 3, 1, 0.015);
    s.rect(3, 18, 11, 2, 0.36);
    s.rect(5, 17, 7, 1, 0.42); // guarda
    s.rect(8, 13, 1, 4, 0.42);
    s.rect(8, 18, 1, h - 26, 0.46);
    s.rect(0, h - 8, 17, 8, 0.2);
    s.rect(0, h - 8, 17, 1, 0.4);
    s.rect(2, h - 5, 13, 1, 0.1);
  },
};

// [ruína, distância da borda, largura, altura, lado, [altura em que se parte, ponto do pedaço de cima, do de baixo]]
const PLAN = [
  ["tower", 38, 14, 62, 1, [30, 5, GOAL]],
  ["temple", 0, 37, 48, 1, [17, 1, 3]],
  ["statue", 36, 17, 47, -1, [39, 4, GOAL]],
  ["cathedral", 1, 34, 62, -1, [28, 2, 6]],
];

// ----- Montanhas -----
// [centro (0 a 1), altura (fração do chão), inclinação], de trás para a frente
const RANGES = [
  {
    lit: 0.115,
    dark: 0.06,
    peaks: [
      [0.13, 0.86, 1.45],
      [0.33, 0.66, 1.2],
      [0.5, 0.94, 1.5],
      [0.68, 0.64, 1.2],
      [0.86, 0.88, 1.5],
    ],
  },
  {
    lit: 0.07,
    dark: 0.03,
    peaks: [
      [0.01, 0.6, 1.1],
      [0.24, 0.52, 1.05],
      [0.4, 0.36, 0.8],
      [0.62, 0.38, 0.8],
      [0.77, 0.56, 1.05],
      [0.985, 0.62, 1.15],
    ],
  },
];

let range, ridge; // montanhas (com HOLE no céu) e altura do horizonte em cada coluna
let stones = []; // as pedras de todas as ruínas
let targets = []; // onde cada raio cai, por ponto
let clouds;
const CLOUD_W = 256;
const CLOUD_H = 64;

function mountains(s) {
  const { w, ground: g } = s;
  const tall = Math.min(g, 104);
  range = new Float32Array(w * s.h).fill(HOLE);
  ridge = new Float32Array(w).fill(g);
  RANGES.forEach(({ lit: bright, dark, peaks }, row) => {
    // em tela larga, as montanhas engordam em vez de se afastar
    const open = Math.min(1, 205 / w) * (s.narrow ? 1.3 : 1);
    for (let x = 0; x < w; x++) {
      const rough = Math.round(hash((x >> 1) + row * 90) * 2.4);
      let best = -99;
      let peak = peaks[0];
      for (const p of peaks) {
        const y = p[1] * tall - Math.abs(x - p[0] * w) * p[2] * open;
        if (y > best) [best, peak] = [y, p];
      }
      const [c, k] = peak;
      const top = Math.max(0, Math.round(g - Math.max(best, 6) + rough));
      ridge[x] = Math.min(ridge[x], top);
      for (let y = top; y < g; y++) {
        const down = y - (g - k * tall); // distância do pico
        const aside = x - c * w;
        // a aresta desce em zigue-zague e separa o lado claro do escuro
        const spine = (Math.abs(((down / 9) % 2) - 1) - 0.5) * 6 + down * 0.16;
        const lit = aside < spine;
        let v = lit ? bright : dark;
        // sulcos que descem do pico, só no lado claro
        if (lit && ((((aside * 1.9 + down) / 9) % 1) + 1) % 1 < 0.13 && down > 14) v = dark;
        if (down < 8 + Math.abs((((aside + 40) / 3) % 2) - 1) * 7) v = lit ? 0.25 : 0.12; // neve
        if (y === top) v = lit ? 0.27 : 0.16;
        // a base some na névoa
        const fog = (y - g + 30) / 30;
        if (fog > 0 && s.dith(x, y, fog * 0.45)) v = 0.1;
        range[y * w + x] = v;
      }
    }
  });
}

function makeClouds() {
  clouds = new Float32Array(CLOUD_W * CLOUD_H);
  const smooth = (u) => u * u * (3 - 2 * u);
  for (const [cell, k] of [
    [32, 0.55],
    [16, 0.28],
    [8, 0.17],
  ]) {
    const at = (x, y) => hash((x % (CLOUD_W / cell)) * 7.3 + (y % (CLOUD_H / cell)) * 131 + cell);
    for (let y = 0; y < CLOUD_H; y++)
      for (let x = 0; x < CLOUD_W; x++) {
        // achatadas: a altura conta em dobro
        const X = Math.floor(x / cell);
        const Y = Math.floor(y / (cell / 2));
        const a = smooth((x % cell) / cell);
        const b = smooth((y % (cell / 2)) / (cell / 2));
        const up = at(X, Y) * (1 - a) + at(X + 1, Y) * a;
        const down = at(X, Y + 1) * (1 - a) + at(X + 1, Y + 1) * a;
        clouds[y * CLOUD_W + x] += k * (up * (1 - b) + down * b);
      }
  }
}

// Corta cada ruína em pedras e já calcula onde cada uma vai parar
function build(s) {
  const { w, ground: g } = s;
  stones = [];
  targets = [];
  for (const [name, off, a, b, side, [cut, first, second]] of PLAN) {
    const art = makeSheet(a, b);
    art.buf.fill(HOLE);
    RUINS[name](art);
    const x0 = side > 0 ? off : w - off - a;
    const y0 = g - b + 1;
    const middle = x0 + a / 2;
    targets[first] = [middle, y0 + 2];
    targets[second] = [middle, y0 + cut];
    for (let row = 0; row * BLOCK_H < b; row++)
      for (let x = -(row % 2) * 3; x < a; x += BLOCK_W) {
        const cells = [];
        for (let j = 0; j < BLOCK_H; j++)
          for (let i = 0; i < BLOCK_W; i++) {
            const px = x + i;
            const py = row * BLOCK_H + j;
            if (px < 0 || px >= a || py >= b) continue;
            const v = art.buf[py * a + px];
            if (v >= 0) cells.push([i, j, v]);
          }
        if (!cells.length) continue;
        const top = row * BLOCK_H < cut;
        const id = stones.length;
        const from = Math.hypot(x + 3 - a / 2, (row * BLOCK_H - (top ? 0 : cut)) * 1.2);
        stones.push({
          cells,
          x: x0 + x,
          y: y0 + row * BLOCK_H,
          point: top ? first : second,
          delay: HIT + from * 0.016 + hash(id) * 0.3,
          drift: (hash(id + 0.5) - 0.5) * 16 + (x + 3 - a / 2) * 0.25,
          turned: hash(id + 7) > 0.5,
          stays: hash(id + 3) > 0.42, // o resto vira pó
        });
      }
  }
  // monte de entulho: as primeiras a cair ficam embaixo
  const pile = new Float32Array(w + 40);
  for (const p of [...stones].sort((m, n) => m.point - n.point || m.delay - n.delay)) {
    const x = Math.max(0, Math.min(w - 1, Math.round(p.x + p.drift + 3)));
    p.rest = g - 2 + Math.floor(hash(x + p.point) * 4) - Math.min(11, pile[x]);
    if (p.stays)
      for (let i = -3; i <= 3; i++) if (pile[x + i] !== undefined) pile[x + i] += 0.9 - Math.abs(i) * 0.18;
  }
}

// ----- Raios -----
// Um caminho quebrado de cima até o alvo, com galhos; plot decide o que fica atrás das montanhas
function bolt(id, x0, x1, y1, plot, k) {
  let x = x0;
  const n = Math.max(2, Math.round(y1 / 5));
  for (let i = 0; i < n; i++) {
    const u = (i + 1) / n;
    const to = i === n - 1 ? x1 : x0 + (x1 - x0) * u + (hash(id * 31 + i) - 0.5) * 11 * (1 - u * 0.5);
    const y = (y1 * i) / n;
    const yy = y1 * u;
    trace(x, y, to, yy, (a, b) => {
      plot(a, b, 0.84 * k);
      if (k > 0.45) plot(a + 1, b, 0.6 * k);
    });
    if (hash(id * 17 + i) > 0.62) {
      // galho
      let bx = to;
      let by = yy;
      const dir = hash(id + i * 3) > 0.5 ? 1 : -1;
      for (let j = 0; j < 3 + hash(i) * 3; j++) {
        const nx = bx + dir * (2 + hash(id * 5 + i + j) * 5);
        const ny = by + 2 + hash(id + i * 7 + j) * 4;
        trace(bx, by, nx, ny, (a, b) => plot(a, b, 0.5 * k * (1 - j * 0.14)));
        bx = nx;
        by = ny;
      }
    }
    x = to;
  }
}
function trace(x0, y0, x1, y1, fn) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i < n; i++) fn(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n));
}
// um clarão só, que apaga devagar: nada de piscar
const fade = (age, length) => (age < 0 || age > length ? 0 : (1 - age / length) ** 1.6);

let strike = { id: 0, at: -9, x: 0 }; // último raio lá atrás
let reach = 1; // até onde o clarão ilumina: 1 é um raio comum
let lastCrash = 99;
let lastHype = 0;

export const strikes = () => strike.id; // quantos raios já caíram lá atrás, para o trovão vir depois

function thunder(s, t, m) {
  // os raios caem nos pratos e nos golpes da música; se ela ficar muito tempo sem, cai um assim mesmo
  const crash = m.heard("crash", "boom").age;
  const rival = m.hype > lastHype && m.scorer === 1; // ponto do Josélio: a tempestade responde
  if ((crash < lastCrash && t - strike.at > 1.6) || t - strike.at > 7 || rival) {
    const id = strike.id + 1;
    // alterna os lados, onde a quadra não esconde
    const u = hash(id * 3.1) * (s.narrow ? 0.4 : 0.2) + 0.03;
    strike = { id, at: t, x: (id % 2 ? u : 1 - u) * s.w, big: rival };
  }
  lastCrash = crash;
  lastHype = m.hype;
}

// ----- Partes vivas -----
function drawSky(s, t, m, light, lx) {
  const { w } = s;
  const wide = w * reach * (strike.big ? 0.6 : 0.38);
  const deep = Math.min(s.ground, 100);
  for (let x = 0; x < w; x++) {
    const near = light * Math.max(0, 1 - Math.abs(x - lx) / wide);
    const end = m.won >= 0 ? deep : Math.min(deep, ridge[x]);
    for (let y = 0; y < end; y++) {
      const i = y * w + x;
      const a = clouds[((y * 0.8) & (CLOUD_H - 1)) * CLOUD_W + ((x + t * 3.2) & (CLOUD_W - 1))];
      const b = clouds[((y + 23) & (CLOUD_H - 1)) * CLOUD_W + ((x + 90 + t * 6.5) & (CLOUD_W - 1))];
      const c = (a + b) / 2 - (y / deep) * 0.22;
      let v = s.dith(x, y, (c - 0.36) * 3.2) ? 0.085 : 0.02;
      if (c > 0.52 && s.dith(x, y, (c - 0.5) * 6)) v = 0.14;
      // o clarão acende as nuvens por dentro
      if (near > 0 && s.dith(x, y, near * (0.35 + c))) v = Math.max(v, 0.14 + 0.24 * near * (0.5 + c));
      s.buf[i] = v;
    }
  }
}

// Na vitória, as montanhas afundam coluna por coluna
function drawRange(s, t, m) {
  const { w, ground: g } = s;
  for (let x = 0; x < w; x++) {
    const f = m.won - 0.25 - hash((x >> 2) + 5) * 0.5; // depressa: a tela logo escurece (finale.js)
    const sink = f > 0 ? Math.min((g - ridge[x]) * (0.62 + hash(x >> 1) * 0.12), f * f * 34) : 0;
    const from = Math.floor(sink);
    for (let y = g - 1; y >= 0; y--) {
      const v = y - from >= 0 ? range[(y - from) * w + x] : HOLE;
      if (v >= 0) s.buf[y * w + x] = v;
    }
  }
}

const since = (m, point) => (m.since(point) < 0 && m.won >= 0 ? m.won : m.since(point));

function drawStones(s, t, m, light, lx) {
  const { w, ground: g } = s;
  const fallen = [];
  for (const p of stones) {
    const age = since(m, p.point);
    const f = age - p.delay;
    if (f > 0) {
      fallen.push([p, f]);
      continue;
    }
    // atingida: treme antes de soltar
    const dx = age >= 0 && !m.calm ? Math.round(Math.sin(t * 60 + p.y) * 0.9) : 0;
    const near = light * Math.max(0, 1 - Math.abs(p.x - lx) / (w * reach * 0.4));
    const hot = age >= 0 ? 0.14 * (1 - age / p.delay) : 0;
    for (const [i, j, v] of p.cells)
      s.px(p.x + i + dx, p.y + j, Math.min(0.8, v * (1 + near * 0.55) + (v > 0.05 ? hot : 0)));
  }
  for (const [p, f] of fallen) {
    const y = p.y + f * f * GRAVITY;
    const landed = y >= p.rest;
    if (landed && !p.stays) continue;
    const time = Math.sqrt(Math.max(0.01, (p.rest - p.y) / GRAVITY));
    const x = p.x + p.drift * Math.min(1, f / time);
    const turn = landed ? p.turned : Math.floor(f * 9 + p.delay * 9) % 2;
    for (const [i, j, v] of p.cells) {
      const shade = landed ? 0.75 : 1.15;
      if (turn) s.px(x + 1 + j, Math.min(y, p.rest) + i - 2, v * shade);
      else s.px(x + i, Math.min(y, p.rest) + j, v * shade);
    }
  }
  // poeira de cada desabamento
  for (let n = 1; n <= GOAL; n++) {
    const age = since(m, n) - HIT - 0.45;
    if (age < 0 || age > 3.4 || !targets[n]) continue;
    for (let k = 0; k < 13; k++) {
      const u = age / 3.4 - hash(k + n) * 0.12;
      if (u < 0) continue;
      const r = 4 + 13 * Math.sqrt(u);
      const cx = targets[n][0] + (hash(k * 3 + n) - 0.5) * 34 * (0.6 + u) + u * 9;
      const cy = g - 2 - hash(k + 40) * 9 - u * 15;
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const d = Math.hypot(i, j * 1.3) / r;
          const X = Math.round(cx + i);
          const Y = Math.round(cy + j);
          if (d < 1 && X >= 0 && Y >= 0 && Y < g + 6 && s.dith(X, Y, (1 - d) * 0.75 * (1 - u)))
            s.glow(X, Y, 0.27);
        }
    }
  }
}

export const tempestade = {
  still(s) {
    const { w, ground: g } = s;
    if (!clouds) makeClouds();
    mountains(s);
    build(s);
    // chão de pedra molhado, em lajes
    s.rect(0, g, w, 1, 0.36);
    for (let y = g + 1; y < s.h; y++) for (let x = 0; x < w; x++) if (s.dith(x, y, 0.1)) s.px(x, y, 0.1);
    for (let i = 0; i < 16; i++) {
      const x = hash(i + 90) * w;
      const y = g + 5 + hash(i + 95) * (s.h - g - 8);
      s.line(x, y, x + 6 + hash(i) * 12, y + hash(i + 2) * 3, 0.2);
    }
    // poças
    for (let i = 0; i < 9; i++) {
      const x = hash(i + 200) * w;
      const y = Math.round(g + 7 + hash(i + 210) * (s.h - g - 10));
      const r = 6 + hash(i + 220) * 9;
      for (let k = -r; k < r; k++) {
        const half = Math.round(Math.sqrt(1 - (k / r) ** 2) * 1.6);
        s.rect(x + k, y - half, 1, half * 2 + 1, 0.055);
        s.px(x + k, y - half, 0.2);
      }
    }
  },
  live(s, t, m) {
    const { w, ground: g } = s;
    if (m.hush)
      strike.at = t - 2; // espera calada, e só volta a cair depois
    else thunder(s, t, m);
    // raio que derruba a ruína do último ponto
    let hit = 0;
    let target = null;
    for (let n = 1; n <= GOAL; n++) {
      const k = m.hush ? 0 : fade(m.struck(n), 0.55);
      if (k > hit && targets[n]) [hit, target] = [k, targets[n]];
    }
    const age = t - strike.at;
    const far = fade(age, strike.big ? 0.9 : 0.6);
    // com menos movimento, o raio aparece, mas o céu não acende inteiro
    // o raio que muda de fase e o do Apagão acendem tudo
    const huge = Math.max(fade(m.thunder, 1.7), fade(m.strike, 0.9));
    reach = huge > 0 ? 6 : 1;
    const light = Math.max(Math.max(far, hit) * (m.calm ? 0.45 : 1), huge);
    const lx = huge > 0 ? w / 2 : hit > far ? target[0] : strike.x;
    drawSky(s, t, m, light, lx);
    if (far > 0) {
      const x1 = Math.max(1, Math.min(w - 2, Math.round(strike.x + (hash(strike.id) - 0.5) * 18)));
      bolt(strike.id, strike.x, x1, ridge[x1] + 3, (x, y, v) => s.glow(x, y, v), far);
    }
    if (huge > 0)
      for (const [i, u] of [0.1, 0.24, 0.9, 0.77].entries())
        bolt(700 + i, w * u, w * (u + (hash(i) - 0.5) * 0.1), g - 12, (x, y, v) => s.glow(x, y, v), huge);
    drawRange(s, t, m);
    // contraluz na crista
    if (light > 0 && m.won < 0.5)
      for (let x = 0; x < w; x++) {
        const near = light * Math.max(0, 1 - Math.abs(x - lx) / (w * reach * 0.35));
        if (near > 0.05) s.glow(x, ridge[x], 0.2 + 0.45 * near);
      }
    // olhos no escuro: na torre, no portal e dentro do capuz, até a pedra cair
    drawStones(s, t, m, light, lx);
    for (const [n, x, y] of [
      [5, 42, g - 41],
      [GOAL, 42, g - 15],
      [4, w - 53 + 6, g - 39],
    ])
      if (since(m, n) < 0 && Math.sin(t * 0.9 + n * 2.3) > -0.85) {
        s.px(x, y, m.up && m.scorer === 1 ? 0.8 : 0.5);
        s.px(x + 2, y, m.up && m.scorer === 1 ? 0.8 : 0.5);
      }
    if (hit > 0)
      bolt(
        target[0] * 3,
        target[0] + (target[0] < w / 2 ? 9 : -9),
        target[0],
        target[1],
        (x, y, v) => s.glow(x, y, v),
        hit,
      );
    // o chão molhado devolve o clarão
    if (light > 0)
      for (let y = g + 1; y < s.h; y++)
        for (let x = 0; x < w; x++) {
          const near =
            light * Math.max(0, 1 - Math.abs(x - lx) / (w * reach * 0.22)) * (1 - (y - g) / (s.h - g));
          if (near > 0 && s.dith(x, y, near * 0.6)) s.glow(x, y, 0.3);
        }
  },
  // Chuva fina: riscos com um terço da largura dos pixels do cenário, em duas distâncias
  fine: 3,
  over(ctx, w, h, t, { rain }) {
    const wind = 0.16;
    for (const [n, speed, long, alpha] of [
      [w * h * 0.0011, 330, 9, 0.32],
      [w * h * 0.0006, 470, 15, 0.55],
    ]) {
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      for (let i = 0; i < n * rain; i++) {
        const span = h + long;
        const y = ((hash(i + speed) * span + t * speed * (0.9 + hash(i) * 0.2)) % span) - long;
        const x = (((hash(i * 1.7 + speed) * w - (y + long) * wind) % w) + w) % w;
        // inclinação em degraus, como o resto do desenho
        for (let k = 0; k < 3; k++)
          ctx.fillRect(
            Math.round(x - k * wind * long * 0.4),
            Math.round(y + (k * long) / 3),
            1,
            Math.ceil(long / 3),
          );
      }
    }
  },
};
