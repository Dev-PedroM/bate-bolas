// Desenho das passivas dos oponentes (game/passives.js): pipa e linha, espadas e sangue, onda sonora e bombardeio.
// Tudo é desenhado do lado esquerdo; na última fase do JOSÉLIO (game/payback.js), o mesmo desenho sai espelhado.
import { H, KITE, PADDLE_W, PADDLE_X, SWORDS, W, WAVE } from "../config.js";
import { S } from "../state.js";
import { bombAt, waveForce } from "../game/passives.js";
import { barHeight } from "../game/rules.js";
import { clamp } from "../utils.js";
import { fill, mirror } from "./power-art.js";

const hash = (n) => {
  const v = Math.sin(n * 127.1 + 3.3) * 43758.5453;
  return v - Math.floor(v);
};
const BLOOD = "#ff2436";
// O que está acontecendo de cada lado: a passiva (s), o que ela fez com a barra (hurts: tudo; hurt: o último), onde ela está e a altura
const onPlayer = () => ({
  s: S.special,
  hurt: S.hurt,
  hurts: [S.hurt],
  hurtAt: S.hurtAt,
  blood: S.blood,
  burst: S.burst,
  y: S.leftY,
  h: barHeight(0),
});
// Chama draw(side) com a quadra espelhada, se alguma passiva atingiu o JOSÉLIO
export function onBoss(ctx, draw) {
  const p = S.payback;
  if (!p) return;
  mirror(ctx, () => draw({ ...p, s: p.over ? null : p, y: S.rightY, h: barHeight(1) }));
}

const P = 3; // lado de cada pixel dos desenhos, em pixels da quadra

// ----- RALÉZITO: a pipa e a linha -----
// Linha em quadradinhos por uma lista de pontos; keep(i) escolhe quais aparecem, shift(i) tira do lugar
function dots(ctx, pts, size, step, keep = () => true, shift = () => [0, 0]) {
  let n = 0;
  let left = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const d = Math.hypot(x1 - x0, y1 - y0);
    for (; left < d; left += step, n++) {
      if (!keep(n)) continue;
      const [sx, sy] = shift(n);
      ctx.fillRect(
        Math.round(x0 + ((x1 - x0) * left) / d + sx) - size / 2,
        Math.round(y0 + ((y1 - y0) * left) / d + sy) - size / 2,
        size,
        size,
      );
    }
    left -= d;
  }
}

function drawLine(ctx, now, { s, burst }) {
  if (s?.k === "pipa" && s.line.length) {
    const u = s.stage === "linha" ? clamp(s.t / KITE.fuse, 0, 1) : 0;
    // esticada, ela pisca cada vez mais depressa até estourar
    ctx.globalAlpha = u ? ((u * 4 + u * u * 5) % 1 < 0.6 ? 1 : 0.35) : 0.8;
    const pts = s.stage === "voa" ? [...s.line, [S.ball.x, S.ball.y]] : s.line;
    dots(ctx, pts, u > 0.7 ? 4 : 3, 5, undefined, (n) => [0, u ? Math.sin(now / 25 + n) * 2.5 * u : 0]);
    ctx.globalAlpha = 1;
    if (u) {
      // mira na ponta: é dali que a barra precisa sair
      const y = s.line.at(-1)[1];
      const r = 16 - 6 * u;
      for (const side of [-1, 1]) fill(ctx, PADDLE_X - 9, y + side * r - 1.5, PADDLE_W + 18, 3);
    }
  }
  if (!burst) return;
  const age = (now - burst.at) / 420;
  if (age > 1) return;
  ctx.globalAlpha = 1 - age;
  dots(ctx, burst.line, 4, 10, undefined, (n) => [
    (hash(n) - 0.5) * 60 * age,
    (hash(n + 90) - 0.5) * 90 * age + 40 * age * age,
  ]);
  ctx.globalAlpha = 1;
}

// A bola virada pipa: losango com varetas e rabiola, no tamanho certo para continuar fácil de seguir
export const isKite = () => S.special?.k === "pipa" && S.special.stage === "voa";
export function drawKite(ctx, [ink, bg], now) {
  const { x, y, vx, vy } = S.ball;
  const tilt = Math.round(Math.sin(now / 110) * 1.4);
  ctx.fillStyle = ink;
  for (let j = -6; j <= 6; j++) {
    const half = 6 - Math.abs(j);
    const lean = Math.round((j * tilt) / 6);
    ctx.fillRect(x + (lean - half) * P - P / 2, y + j * P - P / 2, (half * 2 + 1) * P, P);
  }
  ctx.fillStyle = bg;
  for (let j = -4; j <= 4; j++)
    if (j) ctx.fillRect(x + Math.round((j * tilt) / 6) * P - P / 2, y + j * P - P / 2, P, P);
  for (let i = -4; i <= 4; i++) if (i) ctx.fillRect(x + i * P - P / 2, y - P / 2, P, P);
  // rabiola: lacinhos que ondulam para trás
  ctx.fillStyle = ink;
  const v = Math.hypot(vx, vy) || 1;
  for (let k = 1; k <= 4; k++) {
    const back = 18 + k * 10;
    const wave = Math.sin(now / 80 - k * 1.1) * 5;
    const px = x - (vx / v) * back - (vy / v) * wave;
    const py = y - (vy / v) * back + (vx / v) * wave;
    ctx.fillRect(px - 4, py - 4, 3, 8);
    ctx.fillRect(px + 1, py - 4, 3, 8);
    ctx.fillRect(px - 1, py - 1.5, 2, 3);
  }
}

// ----- SRTA. BALARUFFAS: as espadas -----
// Uma espada deitada: cabo na borda da quadra e lâmina para a direita. "out" vai de 0 (só a linha) a 1
const LONG = 74;
function sword(ctx, y, out, ink, bg) {
  const tip = out * LONG;
  const x = tip - LONG;
  ctx.fillStyle = ink;
  fill(ctx, 0, y - 4.5, Math.max(0, x + LONG - 9), 9);
  fill(ctx, Math.max(0, tip - 9), y - 3, 5, 6);
  fill(ctx, Math.max(0, tip - 4), y - 1.5, 5, 3);
  ctx.fillStyle = bg; // sulco da lâmina
  fill(ctx, Math.max(0, x + 24), y - 1, Math.max(0, tip - 14 - Math.max(0, x + 24)), 2);
  ctx.fillStyle = ink;
  if (x + 16 > 0) fill(ctx, x + 14, y - 10, 5, 20); // guarda
}
function drawSwords(ctx, [ink, bg], now, { s }) {
  if (s?.k !== "espadas") return;
  const rows = [];
  for (let y = 12; y < H; y += 24) if (Math.abs(y - s.y) > s.gap / 2 + 6) rows.push(y);
  const t = s.t - SWORDS.warn;
  if (t < 0) {
    // linhas claras que piscam, mais depressa perto da hora
    const u = clamp(s.t / SWORDS.warn, 0, 1);
    const on = (u * 5 + u * u * 4) % 1 < 0.6;
    ctx.fillStyle = ink;
    ctx.globalAlpha = on ? 0.95 : 0.25;
    for (const y of rows) fill(ctx, 0, y - 1.5, 62, 3);
    // cantos marcando o vão seguro
    ctx.globalAlpha = 0.9;
    for (const side of [-1, 1]) {
      const y = s.y + (side * s.gap) / 2;
      fill(ctx, 48, y - 1.5, 18, 3);
      fill(ctx, 63, side < 0 ? y : y - 14, 3, 14);
    }
    ctx.globalAlpha = 1;
    return;
  }
  const out = Math.min(clamp(t / 0.09, 0, 1), clamp((SWORDS.out - t) / 0.16, 0, 1));
  rows.forEach((y, i) => sword(ctx, y, out * (0.94 + 0.06 * Math.sin(now / 60 + i * 2)), ink, bg));
}

// Sangue: marca por onde a barra ferida passou, escorre e seca
function drawBlood(ctx, now, { blood }) {
  if (!blood.length) return;
  ctx.fillStyle = BLOOD;
  blood.forEach(({ y, at }, i) => {
    const age = (now - at) / 2600;
    if (age > 1) return;
    const id = Math.round(y * 3) + i;
    ctx.globalAlpha = 0.85 * (1 - age ** 3);
    const x = PADDLE_X - 2 + hash(id) * 12;
    const s = 3 + Math.floor(hash(id + 5) * 3) * 2;
    ctx.fillRect(x, y + (hash(id + 9) - 0.5) * 30, s, s);
    // pingo que escorre
    if (hash(id + 20) > 0.55) ctx.fillRect(x + 2, y, 3, 6 + 26 * Math.min(1, age * 2.2));
  });
  ctx.globalAlpha = 1;
}
// Gotas na própria barra, desenhadas por cima dela
export function drawWound(ctx, { hurts, y, h } = onPlayer()) {
  if (!hurts.includes("lenta")) return;
  ctx.fillStyle = BLOOD;
  for (const [u, w, long] of [
    [-0.36, 6, 16],
    [-0.08, 9, 22],
    [0.24, 6, 14],
  ]) {
    fill(ctx, PADDLE_X, y + u * h, w, 5);
    fill(ctx, PADDLE_X, y + u * h, 3, long);
  }
}

// ----- CLASH: a onda sonora -----
// Uma faixa deitada no campo do jogador. O som sai do meio da quadra e corre até a barra dele
function drawWave(ctx, [ink], { s }) {
  if (s?.k !== "onda") return;
  const wide = W / 2 - 8;
  const top = s.y - s.size / 2;
  ctx.fillStyle = ink;
  const border = (thick) => {
    for (let x = 0; x < wide; x += 16) {
      ctx.fillRect(x, top, 9, thick);
      ctx.fillRect(x, top + s.size - thick, 9, thick);
    }
  };
  if (s.t < WAVE.warn) {
    // aviso: a borda pisca, e o som ainda é uma linha quase reta que começa a vibrar
    const u = s.t / WAVE.warn;
    ctx.globalAlpha = (u * 4 + u * u * 3) % 1 < 0.6 ? 0.9 : 0.25;
    border(3);
    ctx.globalAlpha = 0.5;
    for (let x = 0; x < wide; x += 6)
      ctx.fillRect(x, s.y + Math.round((Math.sin(x / 9 - s.t * 30) * 12 * u * u) / P) * P - 1, 6, 3);
    ctx.globalAlpha = 1;
    return;
  }
  const force = waveForce(s);
  const beat = 1 - ((s.t * 3) % 1);
  ctx.globalAlpha = (0.08 + 0.1 * beat) * force;
  ctx.fillRect(0, top, wide, s.size);
  // barras do som, espelhadas no meio da faixa: a altura corre do centro da quadra para o jogador
  for (let x = 0; x < wide; x += 12) {
    const k = (x + s.t * 420) / 12;
    const high = 0.25 + 0.75 * Math.abs(Math.sin(k * 0.55) * Math.sin(k * 0.17 + 1));
    const h = Math.round(((s.size / 2 - 8) * high * (0.7 + 0.3 * beat)) / P) * P * force;
    ctx.globalAlpha = 0.4 * force;
    ctx.fillRect(x + 2, s.y - h, 7, h * 2);
  }
  ctx.globalAlpha = force;
  for (let x = 0; x < wide; x += 6) {
    const w = Math.round((Math.sin(x / 16 + s.t * 26) * 3) / P) * P;
    ctx.fillRect(x, top + w - 1, 6, 4);
    ctx.fillRect(x, top + s.size - w - 3, 6, 4);
  }
  ctx.globalAlpha = 1;
}
// Barra trêmula: ecos dela dos dois lados
export function drawShiver(ctx, ink, { hurts, y: at, h } = onPlayer()) {
  if (!hurts.includes("trêmula")) return;
  const tick = Math.floor(performance.now() / 50);
  ctx.fillStyle = ink;
  for (const side of [-1, 1]) {
    ctx.globalAlpha = 0.45;
    const x = PADDLE_X + (side < 0 ? -7 : PADDLE_W + 4);
    for (let i = 0; i < 4; i++) {
      const y = at + (i / 3 - 0.5) * h * 0.7 + ((tick + i) % 2 ? 4 : -4);
      ctx.fillRect(x + ((tick + i) % 2) * side * 3, y - 5, 3, 10);
    }
  }
  ctx.globalAlpha = 1;
}

// ----- KAISER: o bombardeio -----
function drawBombs(ctx, [ink, bg], now, { s }) {
  if (s?.k !== "bombas") return;
  const cx = PADDLE_X + PADDLE_W / 2;
  s.spots.forEach((y, i) => {
    const left = bombAt(i) - s.t; // quanto falta para estourar
    const r = s.size / 2 - 5;
    ctx.fillStyle = ink;
    if (left > 0) {
      // mira no chão, que fecha quando a bomba dela está caindo
      const near = clamp(1 - left / 0.75, 0, 1);
      const blink = near > 0 && Math.floor(now / 60) % 2;
      ctx.globalAlpha = near > 0 ? (blink ? 1 : 0.55) : 0.3;
      const d = r * (1 - near * 0.35);
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          fill(ctx, cx + sx * d - (sx > 0 ? 12 : 0), y + sy * d - (sy > 0 ? 3 : 0), 12, 3);
          fill(ctx, cx + sx * d - (sx > 0 ? 3 : 0), y + sy * d - (sy > 0 ? 12 : 0), 3, 12);
        }
      ctx.globalAlpha = 1;
      // a bomba vem de cima para o alvo, crescendo como vista do avião
      if (left < 0.5) {
        const u = 1 - left / 0.5;
        const x = cx + (1 - u) * 150;
        const by = y - (1 - u) * 120;
        const k = 1 + u * 0.9;
        fill(ctx, x - 5 * k, by - 8 * k, 10 * k, 13 * k);
        fill(ctx, x - 3 * k, by + 5 * k, 6 * k, 3 * k);
        fill(ctx, x - 7 * k, by - 13 * k, 4 * k, 6 * k);
        fill(ctx, x + 3 * k, by - 13 * k, 4 * k, 6 * k);
        ctx.fillStyle = bg;
        fill(ctx, x - 5 * k, by - 3 * k, 10 * k, 2 * k);
      }
      return;
    }
    const u = -left / 0.5;
    if (u > 1) return;
    // estouro: clarão, bola de fogo em pixels e estilhaços
    ctx.globalAlpha = 1 - u * u;
    if (u < 0.2) fill(ctx, 0, y - s.size / 2, 96, s.size);
    const size = 9 * (1 - u) + 3;
    for (let j = 0; j < 26; j++) {
      const a = hash(j + i * 40) * Math.PI * 2;
      const d = (12 + hash(j + 7 + i) * 52) * Math.sqrt(u);
      fill(ctx, cx + Math.cos(a) * d - size / 2, y + Math.sin(a) * d * 0.8 - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  });
}

// Atrás das barras e da bola
export const drawPayback = (ctx, colors) => onBoss(ctx, (side) => drawPassive(ctx, colors, side));
export function drawPassive(ctx, colors, side = onPlayer()) {
  const now = performance.now();
  ctx.fillStyle = colors[0];
  drawWave(ctx, colors, side);
  drawBlood(ctx, now, side);
  ctx.fillStyle = colors[0];
  drawLine(ctx, now, side);
  drawSwords(ctx, colors, now, side);
  drawBombs(ctx, colors, now, side);
  // lascas que voam da barra quando ela é atingida
  const age = (now - side.hurtAt) / 500;
  if (side.hurt && age < 1) {
    ctx.fillStyle = side.hurt === "lenta" ? BLOOD : colors[0];
    ctx.globalAlpha = 1 - age;
    for (let i = 0; i < 18; i++) {
      const a = hash(i + 3) * Math.PI * 2;
      const d = 10 + 70 * age * (0.4 + hash(i + 60));
      ctx.fillRect(PADDLE_X + 6 + Math.cos(a) * d, side.y + Math.sin(a) * d + 30 * age * age, 5, 5);
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = colors[0];
}
