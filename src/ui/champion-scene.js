// Cena do campeão, desenhada numa grade de pixels grandes, de 0 (preto) a 1 (branco), como a abertura.
// Primeiro, em primeira pessoa: as mãos erguem o troféu diante da torcida. Um flash toma a tela e, quando ele
// some, aparece a foto: o campeão com o troféu no alto e a bola no braço. O rosto é posto por cima em champion.js.
import { clamp } from "../utils.js";
import { drawBall } from "./title-scene.js";

// Tempos, em segundos. FLASH cai junto com o refrão da música: 4 compassos de 12 passos a 105 bpm
export const T = { ergue: 1.5, alto: 3.6, flash: 7.18, foto: 7.42, menu: 7.8, fim: 8.4 };

export const phase = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const ease = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => a + (b - a) * k;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const threshold = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
// número entre 0 e 1, sempre o mesmo para o mesmo n
const hash = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

// Tamanho da grade para uma janela de w por h, e onde o campeão fica na foto
export function championView(w, h) {
  w = Math.max(1, w);
  h = Math.max(1, h);
  const portrait = w / h < 1.15;
  const cell = Math.max(1, portrait ? Math.max(w / 112, h / 230) : Math.min(w / 190, h / 122));
  const gw = Math.ceil(w / cell);
  const gh = Math.ceil(h / cell);
  // deitado, o texto fica à direita; em pé, embaixo
  const hero = portrait
    ? { x: Math.round(gw / 2) + 5, y: Math.round(gh * 0.57) }
    : { x: Math.round(gw * 0.33), y: gh };
  return { gw, gh, cell, portrait, hero, buf: new Float32Array(gw * gh) };
}

// Centro e raios do rosto, na grade
export const faceBox = ({ hero }) => ({ x: hero.x + 1, y: hero.y - 67, rx: 13, ry: 16.5 });

// ----- Torcida: uma fileira atrás da outra, cada pessoa pulando no seu tempo -----
function crowd(x, y, w, h, t, light) {
  const row = Math.floor(y / h);
  const shifted = x + 6000 + (row & 1 ? w >> 1 : 0);
  const n = Math.floor(shifted / w);
  const id = n * 7.3 + row * 91.7;
  const kind = hash(id);
  if (kind < 0.06) return 0;
  const jump = Math.sin(t * (7 + kind * 3) + kind * 40) > 0.2 ? 1 : 0;
  const i = shifted % w;
  const j = y - row * h + jump - 1;
  const v = light * (0.6 + 0.4 * hash(id + 5));
  const head = Math.round(w * 0.45);
  const left = (w - 1 - head) >> 1;
  if (j < 0) return 0;
  const arms = kind > 0.55 && (i === 0 || i === w - 2);
  if (j < head) return arms || (i >= left && i < left + head && !(head > 2 && j === 0 && i === left)) ? v : 0;
  return i < w - 1 ? v * 0.72 : 0;
}

// ----- Troféu: u e v em pixels do desenho, com a base em v = 0 e a boca em v = 30 -----
const cupWidth = (v) => {
  if (v < 0 || v > 30) return -1;
  if (v < 5) return 8;
  if (v < 6.5) return 6;
  if (v < 9) return 6 - (v - 6.5) * 1.5;
  if (v < 12.5) return 2;
  if (v < 14.5) return 3.4;
  if (v < 28) return 10.5 * Math.sqrt(1 - ((28 - v) / 14.6) ** 2);
  return 11.5;
};
function cupTone(u, v, gleam) {
  const w = cupWidth(v);
  if (w < 0 || Math.abs(u) > w) {
    // alças
    const d = Math.hypot((Math.abs(u) - 10) / 5, (v - 21.5) / 5.2);
    return d < 1 && d > 0.62 && Math.abs(u) > 8 ? (u < 0 ? 0.95 : 0.6) : -1;
  }
  if (v < 5) return v > 3.8 ? 0.9 : Math.abs(u) < 5 && v > 1.2 && v < 3 ? 0.85 : 0.35;
  const s = u / w;
  if (Math.abs(u + v * 0.5 - gleam) < 1.6) return 1; // brilho que passa
  if (v > 28) return s < 0.5 ? 1 : 0.75;
  if (s > -0.62 && s < -0.3) return 1;
  return s < -0.3 ? 0.8 : s < 0.35 ? 0.68 : s < 0.75 ? 0.45 : 0.3;
}
const gleamAt = (t) => ((t * 22) % 70) - 20;
export function drawCup(px, cx, base, scale, t, lean = 0) {
  for (let y = Math.floor(base - 31 * scale); y <= base; y++)
    for (let x = Math.floor(cx - 20 * scale); x <= cx + 20 * scale; x++) {
      const v = (base - y) / scale;
      const u = (x - cx) / scale - v * lean;
      const tone = cupTone(u, v, gleamAt(t));
      if (tone >= 0) px(x, y, tone);
      else if (
        [-1.1, 1.1].some((d) => cupTone(u + d / scale, v, 99) >= 0 || cupTone(u, v + d / scale, 99) >= 0)
      )
        px(x, y, 0);
    }
}
// raios de luz curtos em volta de um ponto
export function star(px, x, y, r) {
  for (let k = -r; k <= r; k++) {
    px(x + k, y, 1);
    px(x, y + k, 1);
    if (Math.abs(k) <= r / 2) {
      px(x + k, y + k, 1);
      px(x + k, y - k, 1);
    }
  }
}

// Cápsula de a até b, com contorno preto e sombra no lado de baixo à direita. part: só o contorno ou só o miolo
export function limb(px, [ax, ay, ar], [bx, by, br], tone, part) {
  const r = Math.max(ar, br) + 2;
  const len = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
  for (let y = Math.floor(Math.min(ay, by) - r); y <= Math.max(ay, by) + r; y++)
    for (let x = Math.floor(Math.min(ax, bx) - r); x <= Math.max(ax, bx) + r; x++) {
      const k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len, 0, 1);
      const dx = x - mix(ax, bx, k);
      const dy = y - mix(ay, by, k);
      const d = Math.hypot(dx, dy) / mix(ar, br, k);
      const edge = 1 + 1.3 / mix(ar, br, k);
      if (d <= 1 && part !== "contorno") {
        const v = typeof tone === "function" ? tone(k) : tone;
        px(x, y, dx * 0.8 + dy * 0.6 > mix(ar, br, k) * 0.35 ? v * 0.68 : v);
      } else if (d < edge && part !== "miolo") px(x, y, 0);
    }
}
// Várias cápsulas emendadas, sem contorno entre uma e outra
export function arm(px, pieces) {
  for (const part of ["contorno", "miolo"]) for (const [a, b, tone] of pieces) limb(px, a, b, tone, part);
}

// ----- Flashes das câmeras na torcida: posição e hora sorteadas, mas sempre iguais para o mesmo t -----
function cameraFlashes(px, t, count, chance, place) {
  for (let i = 0; i < count; i++) {
    const clock = t / 0.8 + hash(i + 1);
    const turn = Math.floor(clock);
    const age = (clock - turn) * 0.8;
    if (age > 0.14 || hash(i * 31 + turn * 17) > chance) continue;
    const [x, y] = place(hash(i * 13 + turn * 7), hash(i * 5 + turn * 29));
    star(px, Math.round(x), Math.round(y), age < 0.06 ? 4 : 2);
  }
}

// ----- Cena 1: primeira pessoa -----
function firstPerson(t, view, px, calm) {
  const { gw, gh, buf } = view;
  const up = ease(phase(t, T.ergue, T.alto));
  const mid = gw / 2;
  const sway = calm ? 0 : Math.sin(t * 1.7) * 1.6 * up;
  const scroll = Math.round(up * 62 + (gh - 120) * 0.75 + (calm ? 0 : Math.sin(t * 2.3) * 1.2));
  // o mundo tem y crescendo para baixo: céu, refletores, arquibancada de cima, placas, a de baixo e a quadra
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const X = Math.round(x - mid + sway);
      const wy = Math.round(y - scroll - (X * X) / 900);
      let v;
      if (wy < -34) {
        // fachos que descem dos refletores
        const beam = Math.sin((X * 0.9) / (1 + Math.max(0, -wy - 34) / 60) / 7);
        v = beam > 0.55 && threshold(x, y) < 0.18 ? 0.2 : 0;
      } else if (wy < -20) {
        const i = (((X + 700) % 30) + 30) % 30;
        const lamp = i < 20 && i % 5 !== 4 && (wy + 34) % 5 !== 4;
        v = lamp ? 1 : i < 21 ? 0.25 : 0;
      } else if (wy < -17) v = 0.5;
      else if (wy < 26) v = crowd(X, wy + 17, 6, 7, t, 0.34);
      else if (wy < 34)
        v = wy === 26 || wy === 33 ? 0.6 : (X + 900) % 22 < 14 && wy > 28 && wy < 31 ? 0.4 : 0.08;
      else if (wy < 84) v = crowd(X, wy - 34, 9, 10, t + 9, 0.5);
      else if (wy < 87) v = 0.75;
      else {
        // quadra em perspectiva
        const depth = (wy - 87) / 40;
        const side = 46 + depth * 60;
        if (Math.abs(Math.abs(X) - side) < 1 + depth || (Math.abs(X) < 0.8 + depth && wy > 100)) v = 0.7;
        else v = threshold(x, y) < (Math.abs(X) < side ? 0.1 : 0.26) ? 0.22 : 0;
      }
      buf[y * gw + x] = v;
    }
  cameraFlashes(px, t, 44, mix(0.25, 0.8, up) * (calm ? 0.35 : 1), (a, b) => {
    const X = (a - 0.5) * gw;
    return [X + mid, (b < 0.5 ? mix(-14, 22, b * 2) : mix(36, 80, b * 2 - 1)) + scroll + (X * X) / 900];
  });

  // os braços de quem joga, erguendo o troféu
  const bob = calm ? 0 : Math.round(Math.sin(t * 3.4) * 1.4 * up);
  const cx = Math.round(mid);
  const enter = 1 - ease(phase(t, 0.2, 1));
  const scale = mix(1.75, 1.45, up) * (view.portrait ? 1.1 : 1);
  const base = Math.round(mix(gh + 6, gh * 0.5 + 24, up) + enter * 40) + bob;
  drawCup(px, cx, base, scale, t);
  const skin = 0.62;
  for (const s of [-1, 1]) {
    const hand = [cx + s * 10 * scale, base - 3 * scale];
    const elbow = [cx + s * Math.min(gw * 0.42, 58), gh + 26];
    const at = (k) => [mix(hand[0], elbow[0], k), mix(hand[1], elbow[1], k)];
    limb(px, [...at(0.05), 5.5], [...elbow, 15], (k) => (k > 0.16 && k < 0.36 ? 1 : skin)); // munhequeira branca
    limb(px, [...hand, 6], [hand[0] - s * 2, hand[1] + 3, 6], skin);
    // dedos por cima da base
    for (let f = 0; f < 4; f++) {
      const y = hand[1] - 5 + f * 3.4;
      limb(
        px,
        [hand[0] - s * 2, y, 1.7],
        [hand[0] - s * (8.5 - Math.abs(f - 1.5)), y + 0.4, 1.6],
        skin + 0.12,
      );
    }
  }
}

// ----- Cena 2: a foto -----
function photo(t, view, px, calm) {
  const { gw, gh, buf, hero } = view;
  const { x: hx, y: hy } = hero;
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const X = x - hx;
      const arc = y - (hy - 116) - (X * X) / 620; // arquibancadas em curva
      const l = threshold(x, y);
      let v;
      if (arc < 4) v = l < 0.1 ? 0.16 : 0;
      else if (arc < 15) {
        // refletores acesos, com halo
        const i = ((X % 15) + 15) % 15;
        const d = Math.hypot(i - 7, arc - 9.5);
        v = d < 3.6 ? 1 : l < 1.25 - d / 7 ? 0.45 : 0;
      } else if (arc < 88) {
        const band = (arc - 15) % 24;
        const light = mix(0.36, 0.14, (arc - 15) / 73);
        if (band < 1.2) v = 0.5 * (1 - arc / 130);
        else if (band > 20) v = 0;
        else v = crowd(X, Math.round(arc), 5, 5, calm ? 0 : t, light) * (l < 0.85 ? 1 : 0.4);
      } else if (arc < 90) v = 0.5;
      else v = l < 0.2 ? 0.16 : 0;
      if (y >= hy) v = y < hy + 2 ? 1 : 0; // em pé, a foto acaba aqui e o texto vem embaixo
      // claridade atrás do campeão, para ele se destacar
      const glow = Math.hypot(X / 62, (y - (hy - 62)) / 66);
      if (y < hy && glow < 1 && l < (1 - glow) * 0.55) v = Math.max(v, 0.3);
      buf[y * gw + x] = v;
    }
  cameraFlashes(px, t, 26, calm ? 0.15 : 0.45, (a, b) => {
    const x = a * gw;
    return [x, hy - 116 + ((x - hx) * (x - hx)) / 620 + mix(20, 84, b)];
  });

  const at = (x, y, r) => [hx + x, hy + y, r];
  const skin = 0.66;
  const shirt = 0.95;
  // braço erguido com o troféu
  drawCup(px, hx - 28, hy - 82, 1, t, 0.06);
  arm(px, [
    [at(-27, -84, 3.6), at(-31, -61, 4.8), (k) => (k > 0.22 && k < 0.42 ? 1 : skin)],
    [at(-31, -61, 4.8), at(-16, -41, 7), (k) => (k < 0.34 ? skin : k < 0.45 ? 0.2 : shirt)],
  ]);
  for (let f = 0; f < 3; f++) limb(px, at(-31, -88 + f * 2.8, 1.5), at(-24, -88 + f * 2.8, 1.4), skin + 0.1);
  // pescoço e tronco
  limb(px, at(1, -52, 5.5), at(0, -44, 6.5), skin * 0.8);
  for (let y = -48; y < 0; y++) {
    const k = (y + 48) / 50;
    const w = y < -44 ? 13 + (y + 48) * 2 : mix(21, 15.5, Math.min(1, k * 1.25));
    for (let x = -Math.ceil(w) - 1; x <= w + 1; x++) {
      const inside = Math.abs(x) <= w;
      let v = x > w * 0.45 ? shirt * 0.72 : shirt;
      if (y < -42 && Math.hypot(x / 7, (y + 48) / 5.5) < 1)
        v = Math.hypot(x / 5.6, (y + 48) / 4) < 1 ? skin * 0.8 : 0.2;
      else if (Math.abs(x + y * 0.55 + 17) < 4.5)
        v = 0.2; // faixa atravessada
      else if (Math.abs(x) > w - 2.5 && y > -30) v = 0.2;
      if (inside || y > -36) px(hx + x, hy + y, inside ? v : 0);
    }
  }
  // bola debaixo do braço
  drawBall(px, hx + 26, hy - 14, 11, 0.6);
  arm(px, [
    [at(16, -41, 7), at(30, -28, 5.4), (k) => (k > 0.8 ? 0.2 : shirt * 0.85)],
    [at(31, -26, 4.6), at(38, -13, 4), skin],
    [at(38, -13, 4), at(28, -2, 3.8), (k) => (k > 0.4 && k < 0.65 ? 1 : skin)],
  ]);
  for (let f = 0; f < 3; f++)
    limb(px, at(27 - f * 0.5, -5 + f * 2.8, 1.6), at(19, -6 + f * 3, 1.5), skin + 0.1);
  if (view.portrait)
    for (let y = hy; y < hy + 20; y++) for (let x = 0; x < gw; x++) px(x, y, y < hy + 2 ? 1 : 0);
  // cabeça: sem rosto, à espera da foto, que cobre tudo dentro do contorno
  const { x: fx, y: fy, rx, ry } = faceBox(view);
  limb(px, [fx - rx, fy + 2, 2.6], [fx - rx, fy + 4, 2.4], skin);
  limb(px, [fx + rx, fy + 2, 2.6], [fx + rx, fy + 4, 2.4], skin * 0.8);
  for (let y = Math.floor(fy - ry - 3); y <= fy + ry + 2; y++)
    for (let x = Math.floor(fx - rx - 3); x <= fx + rx + 3; x++) {
      const d = Math.hypot((x - fx) / rx, (y - fy) / ry);
      const hair = y < fy - 7 + ((x * 5) & 3) * 0.6;
      if (d <= 1)
        px(x, y, y > fy - 8 && y < fy - 3 ? 1 : hair ? 0.2 : (x - fx) / rx > 0.55 ? skin * 0.8 : skin + 0.06);
      else if (Math.hypot((x - fx) / (rx + 1.5), (y - fy) / (ry + 1.5)) <= 1) px(x, y, 0);
    }
}

// Desenha o instante t, em segundos, em view.buf. calm: menos movimento e menos flashes
export function renderChampion(t, view, calm = false) {
  const { gw, gh, buf } = view;
  const px = (x, y, v) => {
    if (x >= 0 && y >= 0 && x < gw && y < gh) buf[y * gw + x] = v;
  };
  if (t < T.flash) firstPerson(t, view, px, calm);
  else if (t < T.foto) buf.fill(1);
  else photo(t, view, px, calm);

  const fadeIn = phase(t, 0, 0.7);
  if (fadeIn < 1) buf.forEach((_, i) => threshold(i % gw, (i / gw) | 0) > fadeIn && (buf[i] = 0));
  // um flash da torcida cresce até tomar a tela
  const burst = phase(t, T.flash - 0.3, T.flash);
  if (burst > 0 && burst < 1) {
    const ox = gw * 0.68;
    const oy = gh * 0.42;
    const r = burst ** 2.2 * Math.hypot(gw, gh);
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        const d = Math.hypot(x - ox, y - oy);
        const ray = Math.abs(x - ox) < 2 || Math.abs(y - oy) < 2 ? 0.35 : 1;
        if (d * ray < r * (0.55 + threshold(x, y) * 0.6)) buf[y * gw + x] = 1;
      }
  }
  const reveal = phase(t, T.foto, T.fim);
  if (t >= T.foto && reveal < 1)
    buf.forEach((v, i) => (buf[i] = threshold(i % gw, (i / gw) | 0) > reveal ? 1 : mix(1, v, reveal)));
}
