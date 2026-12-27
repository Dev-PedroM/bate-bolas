// Cena da derrota, na mesma grade de pixels grandes da cena do campeão: o jogador de joelhos, de cabeça baixa, e o
// troféu que ele não alcançou, no alto de um pedestal, debaixo de uma luz forte. O fundo é preto; contra o JOSÉLIO
// (stormy), é a cidadela dele, de pé, com a tempestade (scenery-storm.js).
import { clamp } from "../utils.js";
import { arm, drawCup, ease, limb, phase, star, threshold } from "./champion-scene.js";
import { makeSheet } from "./scenery-kit.js";
import { tempestade } from "./scenery-storm.js";
import { drawBall } from "./title-scene.js";

// Tempos, em segundos: a luz acende sobre o troféu, o jogador aparece, a bola para ao lado dele e o menu entra
export const T = { luz: 0.8, jogador: 1.6, bola: 3.4, menu: 3.6 };
const HOLE = -1; // nada desenhado: aparece o fundo
const PEDESTAL = 58; // altura, na grade

const hash = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

// Tamanho da grade para uma janela de w por h, e onde fica cada coisa. Deitado, o menu fica à direita; em pé, embaixo
export function defeatView(w, h, stormy) {
  w = Math.max(1, w);
  h = Math.max(1, h);
  const portrait = w / h < 1.15;
  const cell = Math.max(1, portrait ? Math.max(w / 112, h / 230) : Math.min(w / 190, h / 122));
  const gw = Math.ceil(w / cell);
  const gh = Math.ceil(h / cell);
  const floor = portrait ? Math.round(gh * 0.55) : gh - 16;
  const hero = portrait ? Math.round(gw * 0.32) : Math.round(Math.max(36, gw * 0.17));
  const cup = portrait ? Math.round(gw * 0.76) : Math.round(gw * 0.42);
  const view = { gw, gh, cell, portrait, floor, hero, cup, sheet: null, still: null };
  view.front = new Float32Array(gw * gh); // jogador, troféu e pedestal
  view.back = new Float32Array(gw * gh); // luz e cenário
  if (stormy) {
    view.sheet = makeSheet(gw, portrait ? floor + 20 : gh);
    view.sheet.ground = floor - 13;
    tempestade.still(view.sheet);
    view.still = view.sheet.buf.slice();
  }
  return view;
}

// O jogador, de lado, olhando para o chão. Desenhado virado para a esquerda e espelhado, para a sombra dos membros
// cair do lado oposto ao do troféu. b: respiração, em pixels
function kneeling(px, x0, floor, b) {
  const flip = (x, y, v) => px(2 * x0 - x, y, v);
  const at = (x, y, r) => [x0 + x, floor + y, r];
  const skin = 0.6;
  const shirt = 0.9;
  const shorts = 0.3;
  // braço de trás: o punho fechado no chão, segurando o peso
  arm(flip, [
    [at(-5, -34 + b, 4.6), at(-14, -21, 3.8), (k) => (k < 0.55 ? shirt * 0.6 : skin * 0.65)],
    [at(-14, -21, 3.6), at(-19, -5, 3.2), (k) => (k > 0.62 && k < 0.84 ? 0.75 : skin * 0.65)],
  ]);
  limb(flip, at(-20, -3, 3.4), at(-18, -3, 3.4), skin * 0.7);
  // pernas: sentado sobre os calcanhares
  arm(flip, [
    [at(-13, -4.5, 4.6), at(9, -4, 4), skin * 0.8],
    [at(8, -4.5, 4), at(14, -4, 4), 0.95],
  ]);
  limb(flip, at(14, -5, 4), at(17, -2, 2.6), 0.55); // tênis, com a ponta no chão
  arm(flip, [[at(9, -14, 7.4), at(-12, -9, 5.8), (k) => (k < 0.62 ? shorts : skin)]]);
  // tronco curvado para a frente
  arm(flip, [
    [at(9, -17, 8), at(6, -27 + b * 0.5, 8.6), shirt],
    [at(6, -27 + b * 0.5, 8.6), at(-2, -37 + b, 7.4), shirt],
  ]);
  for (let k = 0; k < 15; k++)
    for (let i = 0; i < 4; i++) flip(x0 + 11 - k + i, floor - 20 - k + Math.round(b * 0.7), 0.22); // faixa da camisa
  // pescoço e cabeça baixa: cabelo em cima e atrás, faixa branca na testa, o rosto virado para o chão
  limb(flip, at(-5, -41 + b, 4.6), at(-9, -43 + b, 4.6), skin * 0.75);
  const cx = x0 - 14;
  const cy = floor - 44 + b;
  const R = 9.6;
  const [fx, fy] = [-0.42, 0.908]; // para onde o rosto aponta
  for (let y = -12; y <= 12; y++)
    for (let x = -12; x <= 12; x++) {
      const face = x * fx + y * fy;
      const side = x * -fy + y * fx; // para baixo do queixo ou para a nuca
      const d = Math.hypot(face / R, side / (R * 0.92));
      if (d > 1.17) continue;
      let v = 0;
      if (d <= 1) {
        v = face < -1.5 + Math.sin(side * 1.9) * 0.8 ? 0.2 : skin * 0.92;
        if (face > -2.2 && face < 1.2) v = 1;
        if (face < -1.5 && (x * 3 + y * 5) % 11 === 0) v = 0.32; // fios de cabelo
        if (Math.hypot(face - 2.6, side + 4.4) < 1.7) v = skin * 0.6; // orelha
      }
      flip(cx + x, cy + y, v);
    }
  // braço da frente, largado sobre a coxa
  arm(flip, [
    [at(0, -34 + b, 5.2), at(2, -21 + b * 0.5, 4.3), (k) => (k < 0.6 ? shirt * 0.86 : skin)],
    [at(2, -21 + b * 0.5, 4), at(-9, -13, 3.5), (k) => (k > 0.55 && k < 0.82 ? 1 : skin)],
  ]);
  limb(flip, at(-11, -12, 3.6), at(-14, -10.5, 2.8), skin);
}

// Coluna de pedra, alta, com a luz caindo no topo
function pedestal(px, x, floor, light) {
  const top = floor - PEDESTAL;
  const part = (y0, h, half, v) => {
    for (let y = y0; y < y0 + h; y++)
      for (let i = -half - 1; i <= half + 1; i++) {
        if (Math.abs(i) > half) {
          px(x + i, y, 0);
          continue;
        }
        const round = 1 - Math.abs(i / half + 0.25) * 0.55;
        const down = 1 - ((y - top) / PEDESTAL) * 0.62; // escurece para baixo
        px(x + i, y, clamp(v * round * down * light, 0, 1));
      }
  };
  part(top, 3, 16, 1);
  part(top + 3, 2, 14, 0.55);
  part(top + 5, 2, 12, 0.8);
  part(top + 7, PEDESTAL - 15, 10, 0.72);
  for (const i of [-7, -3, 1, 5])
    for (let y = top + 9; y < floor - 10; y++)
      px(x + i, y, clamp(0.3 * (1 - ((y - top) / PEDESTAL) * 0.6) * light, 0, 1)); // caneluras
  part(floor - 8, 3, 12, 0.8);
  part(floor - 5, 5, 16, 0.85);
}

// Facho do alto até o pedestal, a poça de luz no chão e a poeira que flutua nele
function spotlight(glow, view, t, k, calm) {
  const { cup: x, floor, gw } = view;
  const top = floor - PEDESTAL;
  for (let y = 0; y < floor; y++) {
    const half = 15 + y * 0.2;
    // forte até o topo do pedestal e, dali para baixo, só o que passa dos lados
    const strong = y < top ? 1 : 1 - ((y - top) / PEDESTAL) * 0.6;
    for (let i = Math.floor(-half); i <= half; i++) {
      const edge = 1 - Math.abs(i) / half; // 0 na borda, 1 no meio
      const v = (0.14 + 0.3 * edge ** 1.3) * strong * k;
      const l = threshold(x + i, y);
      // a borda se desfaz em pontos; por dentro, dois tons misturados
      if (edge > 0.22 || l < edge * 4.5) glow(x + i, y, l < 0.5 ? v : v * 0.72);
    }
  }
  // clarão em volta do troféu
  for (let y = -30; y <= 30; y++)
    for (let i = -30; i <= 30; i++) {
      const d = Math.hypot(i, y) / 30;
      if (d < 1 && threshold(x + i, top - 16 + y) < (1 - d) * 1.2 * k)
        glow(x + i, top - 16 + y, 0.62 - d * 0.25);
    }
  const wide = Math.min(62, gw * 0.42);
  for (let y = -3; y <= 9; y++)
    for (let i = -Math.ceil(wide); i <= wide; i++) {
      const d = Math.hypot(i / wide, (y - 3) / 6.5);
      if (d < 1 && threshold(x + i, floor + y) < (1 - d) * 1.1 * k)
        glow(x + i, floor + y, d < 0.45 ? 0.6 : 0.3);
    }
  for (let i = 0; i < 26; i++) {
    const u = (hash(i) + (calm ? 0 : t * (0.012 + hash(i + 9) * 0.02))) % 1;
    const y = u * (floor - 4);
    const half = 9 + y * 0.15;
    const sway = calm ? 0 : Math.sin(t * 0.7 + i * 2) * 3;
    if (hash(i + 30) * 0.8 < k) glow(x + (hash(i + 60) * 2 - 1) * half + sway, y, 0.35 + 0.5 * hash(i + 70));
  }
}

// Desenha o instante t, em segundos, em view.back (fundo e luz) e view.front (figuras; HOLE onde não há nada).
// m é o clima do cenário do JOSÉLIO (ver mood, em stadium.js)
export function renderDefeat(t, view, m) {
  const { gw, gh, back, front, floor, hero, cup, sheet, still } = view;
  back.fill(0);
  front.fill(HOLE);
  const put = (buf) => (x, y, v) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < gw && y < gh) buf[y * gw + x] = v;
  };
  const glow = (x, y, v) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < gw && y < gh && back[y * gw + x] < v) back[y * gw + x] = v;
  };
  if (sheet) {
    sheet.buf.set(still);
    tempestade.live(sheet, performance.now() / 1000, m);
    const dawn = phase(t, 0, 1.1);
    sheet.buf.forEach((v, i) => {
      if (threshold(i % gw, (i / gw) | 0) < dawn) back[i] = v * 0.85;
    });
  }
  // a luz acende com uma falha, como um refletor velho
  const since = t - T.luz;
  const k = since < 0 ? 0 : since < 0.08 ? 0.8 : since < 0.2 ? 0.15 : Math.min(1, 0.5 + since * 1.6);
  const px = put(front);
  if (k > 0) {
    spotlight(glow, view, t, k, m.calm);
    pedestal(px, cup, floor, k);
    const base = floor - PEDESTAL - 1;
    drawCup((x, y, v) => px(x, y, v * k), cup, base, 1, t * 0.6);
    // o metal brilha na luz, de vez em quando
    const turn = Math.floor(t / 2.6);
    const age = t / 2.6 - turn;
    if (since > 1 && age < 0.09)
      star(
        px,
        cup + (hash(turn) > 0.5 ? 8 : -9),
        base - 27 + Math.round(hash(turn + 5) * 9),
        age < 0.045 ? 3 : 1,
      );
  }
  // o jogador surge aos poucos do escuro
  const seen = phase(t, T.jogador, T.jogador + 1);
  if (seen > 0) {
    const b = m.calm ? 0 : Math.round(Math.sin(t * 1.7) * 0.5 + 0.5);
    const dim = (x, y, v) => threshold(Math.round(x), Math.round(y)) < seen && px(x, y, v * 0.86);
    kneeling(dim, hero, floor, b);
    // uma gota cai do rosto dele
    const drop = (t % 3.4) / 0.55;
    if (drop < 1 && seen === 1) {
      const y = floor - 38 + 37 * drop * drop;
      px(hero + 18, y, 0.9);
      px(hero + 18, y - 1, 0.5);
    }
    // a bola chega rolando e para atrás dele
    const u = ease(phase(t, T.jogador, T.bola));
    const x = -8 + (hero - 27 + 8) * u;
    drawBall(dim, x, floor - 5, 5, x / 5);
  }
}
