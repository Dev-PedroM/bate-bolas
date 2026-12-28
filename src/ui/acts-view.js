// O que aparece na luta em fases (game/acts.js): barras que tremem, racham e
// se dissolvem, a parede da última fase, o clarão do raio e a tela piscando em vermelho.
import { ACTS, BLACKOUT, CRACK, H, PADDLE_W, PADDLE_X, W, ZAP } from "../config.js";
import { S } from "../state.js";
import { LINES, T, isFalling } from "../game/acts.js";
import { barHeight, crackStage, inWind, solidHeight, windDir } from "../game/rules.js";
import { $, clamp } from "../utils.js";
import { fill, mirror } from "./power-art.js";

const GRAIN = 4; // lado de cada grão da barra, em pixels da quadra
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 3.3) * 43758.5453;
  return v - Math.floor(v);
};
const RIGHT = W - PADDLE_X - PADDLE_W;

// Passagem da primeira fase para a segunda, com ou sem a vitória falsa antes
const enraged = () => S.cut?.kind === "volta";
// Golpe final: o raio já caiu, e a barra dele está para explodir
const isStruck = () => S.cut?.kind === "golpe" && S.cut.t >= T.golpe.raio;

// Tremor do JOSÉLIO: cresce até o raio; na última fase, só um arrepio depois de cada ponto
function tremble() {
  if (S.cut) {
    const { kind, t } = S.cut;
    if (kind === "renasce") return 0;
    if (kind === "golpe") return 2 + 4 * clamp(t / T.golpe.raio, 0, 1);
    const { tremor, virada } = T[kind];
    if (t < tremor) return 0;
    if (t < virada) return kind !== "queda" ? 1.5 + 6.5 * ((t - tremor) / (virada - tremor)) : 5;
    return 6 * Math.max(0, 1 - (t - virada) / 0.8);
  }
  return isFalling() ? 5 * Math.max(0, 1 - (performance.now() - S.woundAt) / 900) : 0;
}

// Grãos que se soltam das pontas para o meio, até sobrar metade da barra
function drawDissolving(ctx, y, h, t) {
  const { dissolve, virada } = T[S.cut.kind];
  const length = virada - dissolve;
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

// Barra inteira ou, com o poder Barra rachada, com a rachadura que atravessa o meio e, depois, em dois pedaços
// com as pontas quebradas em volta do buraco
function drawBar(ctx, i, x, y, h) {
  const stage = crackStage(i);
  if (stage < 0) return ctx.fillRect(x, y - h / 2, PADDLE_W, h);
  if (stage < 2) {
    // cresce de fora para dentro, coluna por coluna, e se alarga no fim
    const gap = stage > 0.75 ? 6 : 4;
    [-3, 0, -2, 2].forEach((at, c) => {
      const top = h / 2 + at - gap / 2;
      if (stage * 5 < c) return fill(ctx, x + c * 3, y - h / 2, 3, h);
      fill(ctx, x + c * 3, y - h / 2, 3, top);
      fill(ctx, x + c * 3, y - h / 2 + top + gap, 3, h - top - gap);
    });
    return;
  }
  const piece = h / 2 - CRACK / 2;
  [0, 2, 1, 2].forEach((up, c) => {
    const down = [2, 0, 2, 1][c];
    fill(ctx, x + c * 3, y - h / 2, 3, piece - up);
    fill(ctx, x + c * 3, y + CRACK / 2 + down, 3, piece - down);
  });
}

// Barra paralisada: treme e solta faíscas
function drawStunned(ctx, ink, i, bar, at, h) {
  const tick = Math.floor(performance.now() / 45);
  ctx.fillStyle = ink;
  drawBar(ctx, i, bar + Math.round((hash(tick) - 0.5) * 5), at, h);
  for (let k = 0; k < 7; k++) {
    const id = tick * 7 + k;
    const x = bar + PADDLE_W / 2 + (hash(id) - 0.5) * 46;
    const y = at + (hash(id + 3) - 0.5) * (h + 24);
    ctx.fillRect(x, y, 9, 3);
    ctx.fillRect(x + (hash(id + 5) > 0.5 ? 6 : 0), y + 3, 3, 6);
  }
}

// Raio do JOSÉLIO: sai da barra da direita, na altura start, e vai até o alvo. wide: grossura; seed muda o caminho
function drawBoltTo(ctx, start, y, wide, seed) {
  const from = RIGHT - 4;
  const to = PADDLE_X + PADDLE_W / 2;
  const turns = 13;
  const point = (i) => {
    const u = i / turns;
    const off = i === 0 || i === turns ? 0 : (i % 2 ? 1 : -1) * (7 + hash(seed + i) * 17);
    return [
      from + (to - from) * (u + (off ? (hash(seed + i + 40) - 0.5) * 0.04 : 0)),
      start + (y - start) * u + off,
    ];
  };
  // trecho inclinado em degraus de 4 pixels, como o resto do desenho
  const run = ([x0, y0], [x1, y1], size) => {
    const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 4));
    for (let k = 0; k < n; k++) {
      const a = y0 + ((y1 - y0) * k) / n;
      const b = y0 + ((y1 - y0) * (k + 1)) / n;
      const x = x0 + ((x1 - x0) * (k + 1)) / n;
      fill(ctx, x, Math.min(a, b) - size / 2, Math.abs(x1 - x0) / n, Math.abs(b - a) + size);
    }
  };
  for (let i = 0; i < turns; i++) {
    const p = point(i);
    run(p, point(i + 1), wide);
    // galhos que saem das pontas
    if (i > 1 && i < turns - 1 && hash(seed + i + 80) > 0.45) {
      const side = i % 2 ? 1 : -1;
      const tip = [p[0] - 26 - hash(seed + i) * 20, p[1] + side * (16 + hash(seed + i + 9) * 18)];
      run(p, tip, Math.max(2, wide * 0.5));
    }
  }
}
// Aviso: a linha fina pisca cada vez mais depressa, com a mira onde o raio vai cair. u vai de 0 a 1
function drawAim(ctx, start, y, u, seed) {
  const on = (u * 4 + u * u * 4) % 1 < 0.6;
  ctx.globalAlpha = on ? 0.8 : 0.15;
  drawBoltTo(ctx, start, y, 3, seed);
  for (const side of [-1, 1]) fill(ctx, PADDLE_X - 8, y + side * 16 - 1.5, PADDLE_W + 16, 3);
  ctx.globalAlpha = 1;
}
export function drawZap(ctx, ink) {
  ctx.fillStyle = ink;
  if (S.zapY !== null) {
    const u = clamp(1 - (ZAP.every - S.zapTime) / ZAP.warn, 0, 1);
    drawAim(ctx, S.rightY, S.zapY, u, Math.round(S.zapY));
  }
  drawStrike(ctx, S.rightY, S.zapped.y, (performance.now() - S.zapped.at) / 350);
}
// Golpe final: o mesmo raio volta da barra do jogador para a dele, mais grosso e mais demorado
function drawOwnBolt(ctx, ink) {
  const { t } = S.cut;
  const { aviso, raio, fim } = T.golpe;
  if (t < aviso) return;
  ctx.fillStyle = ink;
  mirror(ctx, () => {
    if (t < raio) drawAim(ctx, S.leftY, S.rightY, (t - aviso) / (raio - aviso), Math.round(S.rightY));
    // pisca entre dois caminhos até a explosão
    else drawStrike(ctx, S.leftY, S.rightY, (t - raio) / (fim - raio), 16, Math.floor((t - raio) * 14));
  });
}
function drawStrike(ctx, start, y, age, wide = 9, seed = Math.round(y)) {
  if (age >= 1) return;
  ctx.globalAlpha = 1 - age * age;
  drawBoltTo(ctx, start, y, wide * (1 - age * 0.55), seed);
  // estouro onde ele caiu
  for (let i = 0; i < 12; i++) {
    const a = hash(i + 7) * Math.PI * 2;
    const d = 12 + age * (30 + hash(i) * 40);
    fill(ctx, PADDLE_X + 6 + Math.cos(a) * d, y + Math.sin(a) * d, 5, 5);
  }
  ctx.globalAlpha = 1;
}

export function drawLeftBar(ctx, ink) {
  const h = solidHeight(0);
  const ghost = (barHeight(0) - h) / 2; // Barra miragem: as pontas são só imagem, e por isso ficam apagadas
  if (ghost > 0) {
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(PADDLE_X, S.leftY - h / 2 - ghost, PADDLE_W, ghost);
    ctx.fillRect(PADDLE_X, S.leftY + h / 2, PADDLE_W, ghost);
    ctx.globalAlpha = 1;
  }
  if (S.cut?.kind === "renasce" && S.cut.t < T.renasce.tremor) {
    ctx.fillStyle = ink;
    return drawRebuilding(ctx, 0, h);
  }
  if (S.stun > 0) return drawStunned(ctx, ink, 0, PADDLE_X, S.leftY, h);
  if (enraged() && S.cut.t >= T[S.cut.kind].dissolve && S.act === 1)
    return drawDissolving(ctx, S.leftY, h, S.cut.t);
  ctx.fillStyle = ink;
  drawBar(ctx, 0, PADDLE_X, S.leftY, h);
}

// Os cacos da explosão voltam e remontam a barra: a dele, depois da vitória falsa, ou a do jogador, depois da derrota
function drawRebuilding(ctx, i, h) {
  const { kind, t } = S.cut;
  const { monta, tremor } = T[kind];
  const length = tremor - monta;
  const rows = Math.round(h / GRAIN);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < PADDLE_W / GRAIN; c++) {
      const id = r * 3 + c;
      const u = clamp((t - monta - hash(id + 5) * length * 0.45) / (length * 0.5), 0, 1);
      const far = (1 - u) ** 2;
      const away = (60 + hash(id + 70) * 330) * far;
      const x = (i ? RIGHT - away : PADDLE_X + away) + c * GRAIN;
      const y = (i ? S.rightY : S.leftY) - h / 2 + r * GRAIN + (hash(id + 90) - 0.5) * 420 * far;
      ctx.globalAlpha = clamp((t - 0.35) / 0.5, 0, 1) * (0.45 + 0.55 * u);
      ctx.fillRect(Math.round(x), Math.round(y), GRAIN, GRAIN);
    }
  ctx.globalAlpha = 1;
}

export function drawRightBar(ctx, [ink, bg]) {
  const h = barHeight(1);
  if (S.cut?.kind === "volta" && S.cut.t < T.volta.tremor) {
    ctx.fillStyle = ink;
    return drawRebuilding(ctx, 1, h);
  }
  const force = tremble();
  const tick = Math.floor(performance.now() / 33);
  const x = RIGHT + Math.round((hash(tick) - 0.5) * 2 * force);
  const y = S.rightY + Math.round((hash(tick + 400) - 0.5) * 2 * force);
  ctx.fillStyle = ink;
  if (isStruck()) drawStunned(ctx, ink, 1, x, y, h);
  else drawBar(ctx, 1, x, y, h);
  if (isFalling() || (S.cut?.kind === "queda" && S.cut.t > T.queda.tremor)) drawCracks(ctx, x, y, h, bg);
  ctx.fillStyle = ink;
  drawChips(ctx, x, y);
  // riscos de raiva em volta da barra
  if (enraged() && force > 3)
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

// Ventania: riscos que correm para o lado do vento, no campo de quem pegou, e ficam mais fortes com a bola vindo
let blow = 0; // vento na tela: vai aos poucos de um lado para o outro
let drift = 0; // quanto os riscos já andaram
let windSeen = 0;
export function drawWind(ctx, ink) {
  const p = S.permanent.ventania;
  const now = performance.now() / 1000;
  const dt = S.phase === "play" ? Math.min(0.05, now - windSeen) : 0;
  windSeen = now;
  if (!p) {
    blow = 0;
    return;
  }
  blow += clamp(windDir() - blow, -dt * 4, dt * 4); // na calmaria, os riscos param e somem
  drift += blow * dt * 420;
  const span = H + 80;
  ctx.fillStyle = ink;
  ctx.globalAlpha = (inWind() ? 0.38 : 0.18) * Math.abs(blow);
  for (let i = 0; i < 18; i++) {
    const x = 58 + hash(i + 11) * (W / 2 - 80);
    const long = 22 + hash(i + 31) * 44;
    const y = (((hash(i + 51) * span + drift * (0.7 + hash(i + 71) * 0.6)) % span) + span) % span;
    // em degraus, como uma rajada que faz a curva
    for (let k = 0; k < 3; k++)
      ctx.fillRect(
        Math.round((p.w ? W - x : x) + Math.sin(now * 2 + i + k * 0.7) * 5),
        y - 40 + (k * long) / 3,
        3,
        Math.ceil(long / 3),
      );
  }
  ctx.globalAlpha = 1;
}

// Fala do JOSÉLIO: letra por letra, com as reticências mais devagar. age em segundos
function say(ctx, text, y, size, age, [ink, bg]) {
  const word = text.replace(/\.+$/, "");
  const n =
    age * 14 < word.length ? Math.floor(age * 14) : word.length + Math.floor((age - word.length / 14) * 3.5);
  ctx.font = `400 ${size}px "Bate Bolas","Pixelify Sans",monospace`;
  ctx.textBaseline = "middle";
  const width = ctx.measureText(text).width;
  ctx.fillStyle = bg;
  ctx.fillRect(W / 2 - width / 2 - 8, y - size * 0.6, width + 16, size * 1.2);
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.fillText(text.slice(0, Math.max(0, n)), W / 2 - width / 2, y);
}

// Na passagem: quantos sets faltam, junto com o raio, ou a fala dele ao cair para a última fase
export function drawReveal(ctx, label, colors) {
  if (!S.cut) return;
  const { kind, t } = S.cut;
  if (kind === "golpe") return drawOwnBolt(ctx, colors[0]);
  if (kind === "renasce") return;
  const age = t - T[kind].virada;
  if (kind === "queda") {
    if (age > 0) say(ctx, LINES.fall, H / 2, 82, age, colors);
    return;
  }
  if (age < 0.25) return;
  // entra em três tamanhos, em degraus
  const size = age < 0.32 ? 118 : age < 0.4 ? 96 : 82;
  label(`Mais ${ACTS.length - 1} sets`, W / 2, H / 2, size, colors[1]);
}

// Falta um ponto para ele perder: a fala fica acima da bola, que espera no meio
export function drawLastWord(ctx, colors) {
  const age = (performance.now() - S.lastWordAt) / 1000;
  if (isFalling() && age < 2.4) say(ctx, LINES.last, H * 0.28, 96, age - 0.35, colors);
}

// Clarões na página inteira: o cenário acende por trás da quadra no raio, e um véu vermelho cobre tudo no ponto
let lastThunder = S.thunderAt;
let lastWound = S.woundAt;
let lastStrike = S.strikeAt;
const veil = (color, from, duration) => {
  $("veil").style.background = color;
  $("veil").animate?.([{ opacity: from }, { opacity: 0 }], { duration, easing: "ease-out" });
};
// Do flash da câmera de volta para a quadra
export const whiteOut = () => veil("#fff", 1, 1500);
// Da tela de derrota de volta para a luta
export const fadeFromBlack = () => veil("#000", 1, 900);
export function flashPage() {
  if (S.thunderAt !== lastThunder) {
    lastThunder = S.thunderAt;
    const normal = $("stadium").style.opacity || 0.3;
    $("stadium").animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: normal }], 1900);
    veil("#fff", 0.85, 650);
  }
  // Apagão: o raio aparece forte no cenário um instante antes de tudo escurecer (render.js)
  if (S.strikeAt !== lastStrike) {
    lastStrike = S.strikeAt;
    $("stadium").animate?.([{ opacity: 1 }, { opacity: 1 }], BLACKOUT.flash * 1000);
    veil("#fff", 0.3, BLACKOUT.flash * 1000);
  }
  if (S.woundAt !== lastWound) {
    lastWound = S.woundAt;
    veil("#ff1e1e", 0.6, 750);
    // o cenário aparece mais enquanto desaba
    const normal = Number($("stadium").style.opacity || 0.3);
    const strong = Math.max(normal, 0.6);
    $("stadium").animate?.(
      [{ opacity: strong }, { opacity: strong, offset: 0.5 }, { opacity: normal }],
      2600,
    );
  }
}
