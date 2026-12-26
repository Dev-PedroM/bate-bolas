// SRTA. BALARUFFAS: um museu com seis pinturas francesas, redesenhadas em poucos pixels. Cada ponto do jogador
// destrói metade de uma e o resto da anterior; quando ele vence, o museu inteiro desaba.
import { hash, makeSheet } from "./scenery-kit.js";

// Cada pintura desenha numa folha pequena, só dela
const PAINTINGS = {
  // "A Liberdade Guiando o Povo", de Delacroix (1830)
  liberdade(s) {
    const { w, h } = s;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const smoke = 1 - Math.hypot((x - 17) / 17, (y - 9) / 13);
        s.px(x, y, smoke > 0 && s.dith(x, y, smoke * 1.5) ? 0.24 : 0.1);
      }
    for (let x = 0; x < w; x++)
      s.rect(x, h - 4 - Math.round(3 * Math.sin((x / w) * Math.PI) + hash(x) * 1.5), 1, 9, 0.05); // barricada
    s.rect(18, 1, 1, 9, 0.5); // mastro
    s.rect(19, 1, 3, 5, 0.12); // bandeira em três faixas
    s.rect(22, 2, 3, 5, 0.6);
    s.rect(25, 3, 3, 5, 0.32);
    s.line(17, 8, 18, 5, 0.6);
    s.rect(15, 6, 2, 2, 0.6); // cabeça
    s.rect(14, 5, 3, 1, 0.3);
    s.rect(14, 8, 4, 4, 0.55); // vestido
    for (let y = 0; y < 7; y++) s.rect(13 - (y >> 1), 12 + y, 6 + y, 1, y % 3 === 2 ? 0.34 : 0.5);
    s.line(14, 9, 11, 12, 0.5);
    s.line(9, 13, 13, 11, 0.36);
    s.rect(5, 8, 3, 1, 0.02); // homem de cartola
    s.rect(4, 9, 5, 1, 0.02);
    s.rect(5, 10, 3, 2, 0.42);
    s.rect(4, 12, 5, 8, 0.03);
    s.line(2, 17, 11, 9, 0.36);
    s.rect(26, 11, 2, 2, 0.45); // menino
    s.rect(25, 13, 4, 6, 0.28);
    s.line(28, 13, 31, 10, 0.45);
    s.line(25, 14, 23, 16, 0.4);
  },
  // "Impressão, nascer do sol", de Monet (1872)
  impressao(s) {
    const { w, h } = s;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sky = y < 10;
        const k = Math.sin(x * 0.5 + y * 2.1) + Math.sin(x * 0.23 - y);
        s.px(x, y, sky ? (k > 0.7 ? 0.27 : 0.2) : k > 0.5 ? 0.22 : 0.13);
      }
    for (let x = 0; x < w; x += 3)
      s.rect(x, 9 - Math.floor(hash(x) * 4), 1, 2 + Math.floor(hash(x) * 4), 0.12); // mastros na névoa
    s.disc(22, 6, 2, 0.75);
    for (let y = 11; y < h; y++)
      if (y % 2) s.rect(22 - Math.round(hash(y) * 3), y, 3 + Math.round(hash(y + 4) * 2), 1, 0.6);
    const boat = (x, y, k) => {
      s.rect(x, y, 6 * k, 1, 0.02);
      s.rect(x + 1, y + 1, 4 * k, 1, 0.02);
      s.rect(x + 2 * k, y - 2 * k, k, 2 * k, 0.02);
      s.line(x + 3 * k, y - 1, x + 5 * k, y + 2, 0.02);
    };
    boat(10, 17, 2);
    boat(6, 13, 1);
  },
  // "O Tocador de Pífaro", de Manet (1866)
  pifaro(s) {
    const { w, h } = s;
    s.rect(0, 0, w, h, 0.3);
    s.rect(0, h - 4, w, 4, 0.25);
    s.rect(8, 2, 5, 2, 0.12); // barrete
    s.rect(9, 1, 4, 1, 0.4);
    s.rect(8, 4, 4, 3, 0.62);
    s.rect(7, 7, 7, 7, 0.03); // casaco
    for (let y = 8; y < 13; y += 2) s.px(10, y, 0.6);
    s.line(6, 13, 14, 7, 0.65); // faixa atravessada
    s.rect(12, 13, 3, 2, 0.62);
    s.line(3, 7, 11, 6, 0.5); // pífaro
    s.rect(3, 7, 2, 2, 0.6);
    s.rect(7, 14, 3, 9, 0.42); // calça, com a listra escura
    s.rect(11, 14, 3, 9, 0.42);
    s.rect(7, 14, 1, 9, 0.05);
    s.rect(13, 14, 1, 9, 0.05);
    s.rect(6, 23, 4, 1, 0.6);
    s.rect(11, 23, 4, 1, 0.6);
    s.rect(6, 24, 4, 1, 0.03);
    s.rect(11, 24, 4, 1, 0.03);
  },
  // "Napoleão Cruzando os Alpes", de David (1801)
  napoleao(s) {
    const { w, h } = s;
    s.rect(0, 0, w, h, 0.17);
    for (let x = 0; x < w; x++) s.rect(x, 9 - Math.round(x * 0.35) + Math.round(hash(x) * 2), 1, h, 0.1); // encosta
    for (let x = 0; x < w; x++) s.rect(x, 23 - Math.round(x * 0.18), 1, 9, 0.05);
    s.line(5, 21, 13, 11, 0.6); // cavalo empinado
    s.line(6, 21, 14, 12, 0.6);
    s.line(7, 21, 15, 13, 0.6);
    s.disc(7, 19, 2, 0.6);
    s.line(14, 11, 17, 8, 0.6);
    s.rect(16, 7, 3, 2, 0.6);
    s.line(14, 15, 18, 13, 0.55);
    s.line(13, 16, 17, 17, 0.5);
    s.line(6, 21, 4, 25, 0.55);
    s.line(8, 21, 8, 25, 0.5);
    s.line(4, 18, 1, 22, 0.45); // cauda
    s.rect(9, 8, 4, 6, 0.04); // cavaleiro
    s.rect(9, 5, 3, 3, 0.62);
    s.rect(7, 4, 7, 1, 0.02); // bicorne
    s.rect(8, 3, 5, 1, 0.02);
    s.line(12, 8, 16, 2, 0.5); // braço apontando
    for (let i = 0; i < 8; i++) s.rect(1 + (i >> 1), 7 + i, 8 - (i >> 1), 1, i % 3 === 1 ? 0.24 : 0.38); // capa ao vento
  },
  // "A Ponte Japonesa", de Monet (1899)
  ponte(s) {
    const { w, h } = s;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) s.px(x, y, hash(x * 3 + (y >> 2) * 17) > 0.5 ? 0.16 : 0.09); // folhagem
    for (let x = 1; x < w; x += 4)
      for (let y = 0; y < 13; y++) if (hash(x + y * 3) > 0.35) s.px(x + (y > 6 ? 1 : 0), y, 0.24);
    s.rect(0, 15, w, h - 15, 0.07);
    for (let i = 0; i < 9; i++) {
      const x = hash(i * 5) * w;
      const y = 16 + i * 1.2;
      s.rect(x - 2, y, 4 + (i >> 1), 1, 0.3);
      if (i % 2) s.px(x, y - 1, 0.65);
    }
    for (let x = 0; x < w; x++) {
      const arc = Math.round(4.5 * Math.sin((x / (w - 1)) * Math.PI));
      s.rect(x, 13 - arc, 1, 2, 0.55);
      s.px(x, 9 - arc, 0.45);
      if (x % 3 === 1) s.rect(x, 9 - arc, 1, 4, 0.36);
    }
  },
  // "O Balanço", de Fragonard (1767)
  balanco(s) {
    const { w, h } = s;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sky = 1 - Math.hypot((x - 9) / 10, (y - 6) / 12);
        s.px(
          x,
          y,
          sky > 0 && s.dith(x, y, sky * 1.4) ? 0.26 : hash(x * 5 + (y >> 1) * 31) > 0.6 ? 0.12 : 0.06,
        );
      }
    s.line(17, 0, 15, 9, 0.04); // tronco
    s.line(18, 0, 16, 10, 0.04);
    s.line(16, 1, 10, 12, 0.42); // cordas
    s.line(17, 2, 13, 13, 0.42);
    s.rect(10, 8, 2, 2, 0.65);
    s.rect(9, 7, 4, 1, 0.45);
    s.rect(9, 10, 4, 3, 0.62);
    for (let i = 0; i < 5; i++) s.rect(6 - (i >> 1), 12 + i, 9 - i, 1, i % 2 ? 0.45 : 0.68); // saia
    s.line(6, 14, 3, 11, 0.62);
    s.rect(1, 7, 2, 1, 0.7); // o sapato que voa
    s.rect(2, 19, 2, 2, 0.5); // rapaz no jardim
    s.rect(1, 21, 5, 2, 0.32);
    s.line(4, 20, 6, 17, 0.45);
    s.rect(14, 19, 3, 6, 0.3); // estátua
    s.rect(15, 17, 2, 2, 0.36);
  },
};

// [pintura, distância da borda, y, largura, altura, lado], na ordem em que são destruídas
const WIDE = [
  ["impressao", 8, 20, 32, 22, -1],
  ["pifaro", 5, 53, 20, 26, 1],
  ["balanco", 30, 53, 20, 26, -1],
  ["napoleao", 31, 53, 20, 26, 1],
  ["ponte", 5, 53, 20, 26, -1],
  ["liberdade", 8, 20, 32, 22, 1],
];
const NARROW = [
  ["pifaro", 8, 54, 20, 26, 1],
  ["ponte", 8, 54, 20, 26, -1],
  ["liberdade", 39, 57, 32, 22, 1],
];
const FALL = 2.1; // segundos que uma metade leva para se desfazer
let hung = []; // pinturas na parede: { x, y, w, h, art, seed, breaks: [ponto da 1ª metade, ponto da 2ª] }

function hang(s) {
  const list = s.narrow ? NARROW : WIDE;
  hung = list.map(([name, x, y, w, h, side], i) => {
    const art = makeSheet(w, h);
    PAINTINGS[name](art);
    const first = s.narrow ? i * 2 + 1 : i + 1;
    // as alturas foram pensadas para o chão em 90
    return {
      x: side > 0 ? x : s.w - x - w,
      y: y + s.ground - 90,
      w,
      h,
      art,
      seed: i * 71 + 5,
      breaks: [first, first + 1],
    };
  });
}

// Metade de cima à direita (0) ou de baixo à esquerda (1), separadas por uma rachadura em zigue-zague
const half = (p, x, y) => (x / p.w + (hash((y >> 1) + p.seed) - 0.5) * 0.3 > y / p.h ? 0 : 1);

function painting(s, p, m) {
  const [a, b] = p.breaks.map((n) => m.since(n)); // segundos desde cada ponto, ou -1
  const drop = b > 1 ? (b - 1) ** 2 * 90 : 0; // a moldura vazia despenca por último
  const tilt = a >= 0 ? Math.min(1, a * 3) * 0.09 : 0;
  const at = (x, y) => y + (x - p.w / 2) * tilt + drop;
  if (p.y + drop < s.ground)
    for (let k = -3; k < 0; k++) {
      const v = [0.24, 0.42, 0.3][k + 3];
      for (let x = k; x < p.w - k; x++) {
        s.floorPx(p.x + x, at(x, p.y + k), v);
        s.floorPx(p.x + x, at(x, p.y + p.h - k - 1), v * 0.8);
      }
      for (let y = k; y < p.h - k; y++) {
        s.floorPx(p.x + k, at(k, p.y + y), v);
        s.floorPx(p.x + p.w - k - 1, at(p.w, p.y + y), v * 0.8);
      }
    }
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const v = p.art.buf[y * p.w + x];
      const since = half(p, x, y) ? b : a;
      if (since < 0) {
        // a borda da rachadura aparece assim que a outra metade cai
        const torn = a >= 0 && half(p, x + 1, y) === 0;
        s.px(p.x + x, at(x, p.y + y), torn ? 0.02 : v);
        continue;
      }
      // cada pixel se solta na sua hora e cai girando no ar
      const f = since - hash(x * 13 + y * 7 + p.seed) * (FALL * 0.6);
      if (f < 0) s.px(p.x + x, at(x, p.y + y), v);
      else {
        s.px(p.x + x, at(x, p.y + y), 0.025);
        const fall = f * f * 46;
        const side = (hash(x + y * 31) - 0.5) * 26 * f;
        if (p.y + y + fall < s.ground) s.floorPx(p.x + x + side, p.y + y + fall, v + 0.08);
      }
    }
  // montinho de restos no chão
  const pile = Math.max(0, Math.min(1, a - 1)) * 0.5 + Math.max(0, Math.min(1, b - 1)) * 0.5;
  for (let x = 0; x < p.w; x++)
    s.rect(
      p.x + x,
      s.ground - Math.round(pile * 4 * Math.sin((x / p.w) * Math.PI) * (0.5 + hash(x + p.seed))),
      1,
      5,
      0.2 + hash(x) * 0.12,
    );
}

function visitor(s, x, base, id, t, m) {
  const flee = m.won >= 0 ? m.won * 46 * (x < s.w / 2 ? -1 : 1) : 0;
  const X = x + flee;
  const v = 0.17 + hash(id) * 0.05;
  const step = m.won >= 0 ? Math.floor(t * 12 + id) % 2 : 0;
  const scared = m.up || m.won >= 0;
  const jump = scared ? m.jump(id, 2) : 0;
  s.rect(X, base - 13 - jump, 5, 8, v);
  s.rect(X + 1, base - 17 - jump, 3, 3, v * 1.4);
  if (hash(id + 3) > 0.5) s.rect(X, base - 18 - jump, 5, 1, v * 1.8);
  s.rect(X + (step ? 0 : 1), base - 5 - jump, 1, 5, v);
  s.rect(X + (step ? 4 : 3), base - 5 - jump, 1, 5, v);
  if (scared) {
    s.rect(X - 1, base - 19 - jump, 1, 7, v);
    s.rect(X + 5, base - 19 - jump, 1, 7, v);
  }
}

// O que aparece por trás das paredes: a cidade à noite
function outside(s) {
  const { w, ground: g } = s;
  for (let y = 0; y < g; y++) s.rect(0, y, w, 1, 0);
  for (let i = 0; i < w / 3; i++) s.px(hash(i + 800) * w, hash(i + 850) * g * 0.7, 0.2 + hash(i) * 0.25);
  for (let x = 0; x < w; x += 7) {
    const h = 8 + Math.round(hash(x + 3) * 14);
    s.rect(x, g - h, 7, h, 0.09);
    s.rect(x, g - h, 7, 1, 0.16);
    for (let y = g - h + 3; y < g - 1; y += 4) if (hash(x + y) > 0.5) s.rect(x + 2, y, 1, 2, 0.3);
  }
  // torre de ferro
  const cx = s.narrow ? Math.round(w / 2) : 34;
  for (let y = 0; y < 66; y++) {
    const half = 1 + 13 * (y / 66) ** 2.6 + y * 0.05;
    const open = y > 50 && y < 66;
    for (let x = -Math.round(half); x <= half; x++) {
      const inside = open ? Math.abs(x) > half * 0.55 : true;
      if (inside) s.px(cx + x, g - 66 + y, (x + y) % 2 ? 0.26 : 0.14);
    }
  }
  s.rect(cx, g - 72, 1, 7, 0.3);
  s.rect(cx - 6, g - 21, 13, 2, 0.3);
  s.rect(cx - 3, g - 42, 7, 1, 0.3);
}

const TILE = 8;
let room; // cópia da sala, para fazê-la em pedaços
function collapse(s, m) {
  const { w, ground: g } = s;
  const t = m.won;
  room ??= new Float32Array(s.buf.length);
  if (room.length !== s.buf.length) room = new Float32Array(s.buf.length);
  room.set(s.buf);
  outside(s);
  const shake = m.calm || t > 2.6 ? 0 : Math.round(Math.sin(t * 70) * 1.4);
  for (let ty = 0; ty < g; ty += TILE)
    for (let tx = 0; tx < w; tx += TILE) {
      const id = tx * 3 + ty * 11;
      // o teto cai primeiro; as paredes, dos cantos de cima para baixo
      const f = t - 0.35 - (ty / g) * 1.5 - hash(id) * 1.1;
      const dy = f > 0 ? f * f * 70 : 0;
      const dx = f > 0 ? (hash(id + 1) - 0.5) * 22 * f : shake;
      if (ty + dy > g) continue;
      for (let j = 0; j < TILE && ty + j < g; j++)
        for (let i = 0; i < TILE && tx + i < w; i++) {
          // pedaço de borda irregular
          if (f > 0 && (i === 0 || j === 0) && hash(id + i * 3 + j) > 0.5) continue;
          s.floorPx(tx + i + dx, ty + j + dy, room[(ty + j) * w + tx + i] + (f > 0 ? 0.04 : 0));
        }
    }
  // entulho subindo e poeira
  const pile = Math.max(0, Math.min(1, (t - 0.8) / 2.4));
  for (let x = 0; x < w; x++) {
    const top = Math.round(pile * (7 + 6 * Math.sin(x * 0.11) + 5 * hash(x >> 2)));
    for (let y = 0; y < top; y++) s.px(x, g - y, hash((x >> 1) * 7 + (y >> 1) * 13) > 0.5 ? 0.22 : 0.12);
    if (top > 0) s.px(x, g - top, 0.32);
  }
  const dust = Math.max(0, Math.min(1, t / 1.2)) * Math.max(0, 1 - (t - 2) / 3.5);
  if (dust > 0)
    for (let y = Math.max(0, g - 50); y < g; y++)
      for (let x = 0; x < w; x++)
        if (s.dith(x, y, dust * 0.6 * ((y - g + 50) / 50) * (0.6 + 0.4 * Math.sin(x * 0.09 + t * 2))))
          s.glow(x, y, 0.3);
}

export const museu = {
  still(s) {
    const { w, ground: g } = s;
    hang(s);
    // parede com molduras, rodapé e claraboia
    for (let y = 0; y < g; y++) for (let x = 0; x < w; x++) s.px(x, y, s.dith(x, y, 0.25) ? 0.075 : 0.055);
    s.rect(0, 0, w, 9, 0.03);
    for (let x = 0; x < w; x += 12) {
      s.line(x, 0, x + (x - w / 2) * 0.06, 8, 0.16);
      if (hash(x) > 0.4) s.px(x + 5, 3, 0.36);
    }
    s.rect(0, 9, w, 1, 0.32);
    s.rect(0, 10, w, 2, 0.16);
    s.rect(0, 12, w, 1, 0.26);
    for (let x = 0; x < w; x += 4) s.rect(x, 13, 2, 1, 0.2);
    s.rect(0, g - 5, w, 1, 0.26);
    s.rect(0, g - 4, w, 4, 0.12);
    // luz em cima de cada pintura
    for (const p of hung) {
      const cx = p.x + p.w / 2;
      s.rect(cx - 3, p.y - 8, 6, 1, 0.45);
      for (let y = -7; y < p.h + 7; y++)
        for (let x = -p.w / 2 - 6; x < p.w / 2 + 6; x++)
          if (
            Math.abs(x) < 6 + (y + 8) * 0.7 &&
            s.dith((cx + x) | 0, (p.y + y) | 0, 0.3 * (1 - y / (p.h + 12)))
          )
            s.glow(cx + x, p.y + y, 0.13);
      s.rect(cx - 3, p.y + p.h + 5, 6, 1, 0.3); // plaquinha
    }
    // piso de tacos em perspectiva
    s.rect(0, g, w, 1, 0.34);
    for (let y = g + 1; y < s.h; y++)
      for (let x = 0; x < w; x++) {
        const d = 1 + (y - g) * 0.05;
        const u = Math.floor((x - w / 2) / d / 8);
        const v = Math.floor(Math.sqrt(y - g) * 1.6);
        if ((((u + v) % 2) + 2) % 2 === 0) s.px(x, y, s.dith(x, y, 0.5) ? 0.11 : 0.07);
      }
  },
  live(s, t, m) {
    const { w, ground: g } = s;
    s.floorPx = (x, y, v) => y < g && s.px(x, y, v);
    for (const p of hung) painting(s, p, m);
    // a cada ponto, o prédio treme e solta pedrinhas do teto
    if (m.hype > 0 && m.scorer === 0 && m.won < 0)
      for (let i = 0; i < 26; i++) {
        const f = (1 - m.hype) * 1.8 - hash(i) * 0.7;
        if (f > 0) s.floorPx(hash(i * 7 + m.score[0]) * w, 13 + f * f * 60, 0.34);
      }
    if (m.won >= 0) collapse(s, m);
    // cordão de isolamento e visitantes
    const base = g + 9;
    for (let x = 3; x < w; x += 18) {
      s.rect(x, base - 9, 1, 9, 0.36);
      s.rect(x - 1, base - 10, 3, 1, 0.45);
      s.rect(x - 1, base, 3, 1, 0.3);
      for (let i = 0; i < 18; i++) s.px(x + i, base - 8 + Math.sin((i / 18) * Math.PI) * 3, 0.26);
    }
    for (let i = 0; i < 5; i++) {
      visitor(s, 7 + i * 13 + hash(i) * 5, g + 18, i, t, m);
      if (!s.narrow) visitor(s, w - 12 - i * 13 - hash(i + 9) * 5, g + 18, i + 9, t, m);
      else if (i < 3) visitor(s, 74 + i * 12, g + 18, i + 9, t, m);
    }
  },
};
