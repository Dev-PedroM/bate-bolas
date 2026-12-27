// O que aparece na luta em fases (game/acts.js): barras que tremem, racham e
// se dissolvem, a parede da última fase, o clarão do raio e a tela piscando em vermelho.
import { ACTS, H, PADDLE_W, PADDLE_X, W } from "../config.js";
import { S } from "../state.js";
import { T, isFalling } from "../game/acts.js";
import { barHeight } from "../game/rules.js";
import { $, clamp } from "../utils.js";

const GRAIN = 4; // lado de cada grão da barra, em pixels da quadra
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 3.3) * 43758.5453;
  return v - Math.floor(v);
};
const RIGHT = W - PADDLE_X - PADDLE_W;

// Tremor do JOSÉLIO: cresce até o raio; na última fase, só um arrepio depois de cada ponto
function tremble() {
  if (S.cut) {
    const { kind, t } = S.cut;
    const { tremor, raio } = T[kind];
    if (t < tremor) return 0;
    if (t < raio) return kind === "raiva" ? 1.5 + 6.5 * ((t - tremor) / (raio - tremor)) : 5;
    return 6 * Math.max(0, 1 - (t - raio) / 0.8);
  }
  return isFalling() ? 5 * Math.max(0, 1 - (performance.now() - S.woundAt) / 900) : 0;
}

// Grãos que se soltam das pontas para o meio, até sobrar metade da barra
function drawDissolving(ctx, y, h, t) {
  const { dissolve, raio } = T.raiva;
  const length = raio - dissolve;
  const rows = Math.round(h / GRAIN);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < PADDLE_W / GRAIN; c++) {
      const id = r * 3 + c;
      const tip = Math.min(r, rows - 1 - r) / (rows / 4); // 0 na ponta, 1 onde a barra nova começa
      const x0 = PADDLE_X + c * GRAIN;
      const y0 = y - h / 2 + r * GRAIN;
      const age = tip >= 1 ? -1 : t - dissolve - length * (tip * 0.62 + hash(id) * 0.14);
      if (age < 0) {
        ctx.fillRect(x0, y0, GRAIN, GRAIN);
        continue;
      }
      const life = 0.55 + hash(id + 50) * 0.5;
      if (age > life) continue;
      const u = age / life;
      const side = r < rows / 2 ? -1 : 1;
      const s = u > 0.55 ? GRAIN / 2 : GRAIN;
      ctx.globalAlpha = 1 - u * 0.75;
      ctx.fillRect(
        x0 + (hash(id + 9) - 0.25) * 70 * u,
        y0 + side * 22 * u * hash(id + 20) + 50 * u * u,
        s,
        s,
      );
    }
  ctx.globalAlpha = 1;
}

// Rachaduras: mais uma a cada ponto da última fase
function drawCracks(ctx, x, y, h, bg) {
  const n = 2 + S.score[0];
  ctx.fillStyle = bg;
  for (let i = 0; i < n; i++) {
    const at = y - h / 2 + h * ((i * 0.38 + 0.21) % 0.94);
    for (let c = 0; c < 4; c++) ctx.fillRect(x + c * 3, at + Math.round((hash(i * 5 + c) - 0.5) * 9), 3, 3);
    // lascas arrancadas das beiradas
    if (i > 2) ctx.fillRect(x + (i % 2) * (PADDLE_W - 4), at + 8, 4, 5);
  }
}

// Pedacinhos que caem da barra dele a cada ponto da última fase
function drawChips(ctx, x, y) {
  const u = (performance.now() - S.woundAt) / 1100;
  if (u < 0 || u > 1 || !isFalling()) return;
  for (let i = 0; i < 16; i++) {
    ctx.globalAlpha = 1 - u;
    const s = 3 + Math.floor(hash(i) * 3);
    ctx.fillRect(
      x + 6 + (hash(i + 30) - 0.7) * 90 * u,
      y + (hash(i + 60) - 0.5) * 90 + 170 * u * u - 40 * u * hash(i + 4),
      s,
      s,
    );
  }
  ctx.globalAlpha = 1;
}

export function drawLeftBar(ctx, ink) {
  const h = barHeight(0);
  if (S.cut?.kind === "raiva" && S.cut.t >= T.raiva.dissolve && S.act === 1)
    return drawDissolving(ctx, S.leftY, h, S.cut.t);
  ctx.fillStyle = ink;
  ctx.fillRect(PADDLE_X, S.leftY - h / 2, PADDLE_W, h);
}

export function drawRightBar(ctx, [ink, bg]) {
  const h = barHeight(1);
  const force = tremble();
  const tick = Math.floor(performance.now() / 33);
  const x = RIGHT + Math.round((hash(tick) - 0.5) * 2 * force);
  const y = S.rightY + Math.round((hash(tick + 400) - 0.5) * 2 * force);
  ctx.fillStyle = ink;
  ctx.fillRect(x, y - h / 2, PADDLE_W, h);
  if (isFalling() || (S.cut?.kind === "queda" && S.cut.t > T.queda.tremor)) drawCracks(ctx, x, y, h, bg);
  ctx.fillStyle = ink;
  drawChips(ctx, x, y);
  // riscos de raiva em volta da barra
  if (S.cut?.kind === "raiva" && force > 3)
    for (let i = 0; i < 6; i++) {
      const id = Math.floor(tick / 2) * 7 + i;
      if (hash(id) > force / 9) continue;
      const side = i % 2 ? 1 : -1;
      ctx.fillRect(
        x + 5 + side * (13 + hash(id + 2) * 14) - (side < 0 ? 8 : 0),
        y + (hash(id + 1) - 0.5) * h * 1.2,
        8,
        3,
      );
    }
}

// Parede atrás do jogador na última fase: uma linha tracejada que acende onde a bola bate
export function drawWall(ctx, ink) {
  if (!isFalling()) return;
  ctx.fillStyle = ink;
  const age = S.wall ? (performance.now() - S.wall.at) / 500 : 9;
  for (let y = 0; y < H; y += 20) {
    const near = age < 1 ? (1 - age) * clamp(1 - Math.abs(y + 6 - S.wall.y) / 110, 0, 1) : 0;
    ctx.globalAlpha = 0.35 + 0.65 * near;
    ctx.fillRect(0, y, 4 + Math.round(near * 5), 12);
  }
  ctx.globalAlpha = 1;
}

// Quantos sets faltam, junto com o raio
export function drawReveal(label, bg) {
  if (!S.cut) return;
  const { kind, t } = S.cut;
  const age = t - T[kind].raio;
  if (age < 0.25) return;
  const text = kind === "raiva" ? `Mais ${ACTS.length - 1} sets` : "Último set";
  // entra em três tamanhos, em degraus
  const size = age < 0.32 ? 118 : age < 0.4 ? 96 : 82;
  label(text, W / 2, H / 2, size, bg);
}

// Clarões na página inteira: o cenário acende por trás da quadra no raio, e um véu vermelho cobre tudo no ponto
let lastThunder = S.thunderAt;
let lastWound = S.woundAt;
export function flashPage() {
  if (S.thunderAt !== lastThunder) {
    lastThunder = S.thunderAt;
    const normal = $("stadium").style.opacity || 0.25;
    $("stadium").animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: normal }], 1900);
    $("veil").style.background = "#fff";
    $("veil").animate?.([{ opacity: 0.85 }, { opacity: 0 }], { duration: 650, easing: "ease-out" });
  }
  if (S.woundAt !== lastWound) {
    lastWound = S.woundAt;
    $("veil").style.background = "#ff1e1e";
    $("veil").animate?.([{ opacity: 0.6 }, { opacity: 0 }], { duration: 750, easing: "ease-out" });
    // o cenário aparece mais enquanto desaba
    const normal = Number($("stadium").style.opacity || 0.25);
    const strong = Math.max(normal, 0.6);
    $("stadium").animate?.(
      [{ opacity: strong }, { opacity: strong, offset: 0.5 }, { opacity: normal }],
      2600,
    );
  }
}
