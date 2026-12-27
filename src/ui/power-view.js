// Poderes na quadra: a ficha que aparece no meio, o voo até quem pegou e os cartões dos poderes ativos.
// Só desenha: quem decide tudo é o jogo (game/powers.js e game/engine.js). No ONLINE, cada aparelho desenha o seu.
import { S } from "../state.js";
import {
  BLACKOUT,
  H,
  ORB_LIFE,
  ORB_RADIUS,
  PADDLE_X,
  POWERS,
  POWER_TIME,
  SHARED_POWERS,
  W,
} from "../config.js";
import { barHeight, crackStage, isExtreme, isHidden, isPvp } from "../game/rules.js";
import { clamp } from "../utils.js";
import { drawIcon, fill } from "./power-art.js";

const FLY = 0.45; // segundos do voo da ficha até o cartão
const NEW = 0.5; // segundos em que o cartão novo pisca
const PX = 3; // pixel do desenho da ficha, em unidades da quadra

let ctx, ink, bg, now;
let seen = null; // última ficha vista na quadra, para saber de onde ela saiu
let flight = null; // { k, x, y, at, id } e, quando o cartão tem lugar, { tx, ty }
let burst = null; // { x, y, at }
const born = {}; // quando cada cartão apareceu

const mix = (a, b, k) => a + (b - a) * k;
const box = (x, y, w, h, color = ink) => {
  ctx.fillStyle = color;
  fill(ctx, x, y, w, h);
};
// Placa inclinada, em degraus, como as barras do menu. to: pedaço preenchido, de 0 a 1
function slab(x, y, w, h, color, to = 1) {
  const rows = Math.max(4, Math.round(h / 3));
  const slope = h / 3 / rows;
  ctx.fillStyle = color;
  for (let i = 0; i < rows; i++)
    fill(ctx, x + (rows - 1 - i) * slope, y + (i * h) / rows, Math.max(0, w - h / 3) * to, h / rows);
}
// Três riscos de velocidade, da ponta (x, y) para o lado dir
function streaks(x, y, length, dir, size = 4) {
  [1, 0.62, 0.34].forEach((k, i) => {
    const w = length * k * (0.88 + 0.12 * Math.sin(now * 14 + i * 2));
    box(dir > 0 ? x : x - w, y + i * size * 2.4, w, size);
  });
}
const logoFont = (size) => `400 ${size}px "Bate Bolas","Pixelify Sans",monospace`;

// ----- Ficha na quadra -----
// Disco em pixels: preto com aro. squash achata para o giro de moeda
function disc(x, y, r, squash) {
  for (let j = -r; j <= r; j++) {
    const half = Math.round(Math.sqrt(r * r + r * 0.6 - j * j) * squash);
    if (half < 0 || Number.isNaN(half)) continue;
    box(x - half * PX - PX / 2, y + j * PX - PX / 2, (2 * half + 1) * PX, PX, ink);
    const inner =
      Math.round(Math.sqrt(Math.max(0, (r - 1) ** 2 + r * 0.4 - j * j)) * squash) - (squash < 0.3 ? 1 : 0);
    if (Math.abs(j) < r && inner > 0)
      box(x - inner * PX + PX / 2, y + j * PX - PX / 2, (2 * inner - 1) * PX, PX, bg);
  }
}
export function drawOrb(context, colors, time) {
  start(context, colors, time);
  const o = S.orb;
  if (!o) return;
  const age = ORB_LIFE - o.life;
  const leaving = o.life < 2 && ((o.life * 8) | 0) % 2;
  // entra girando rápido e depois dá uma volta de vez em quando
  const turn = age < 0.7 ? (1 - age / 0.7) ** 2 * 9 : Math.max(0, (o.life % 3) - 2.4) * (Math.PI / 0.6);
  const squash = Math.max(0.08, Math.abs(Math.cos(turn)));
  if (!leaving) {
    disc(o.x, o.y, Math.round(ORB_RADIUS / PX) + 1, squash);
    ctx.fillStyle = ink;
    if (squash > 0.25) drawIcon(ctx, o.k, o.x, o.y, 2, squash);
  }
  // anel de 15 traços: um some a cada segundo
  const left = Math.ceil((o.life / ORB_LIFE) * 15);
  for (let i = 0; i < left; i++) {
    const a = -Math.PI / 2 - (i / 15) * Math.PI * 2 + now * 0.5;
    const d = ORB_RADIUS + 15 + (i % 3 === 0 ? 2 : 0);
    box(o.x + Math.cos(a) * d - 2.5, o.y + Math.sin(a) * d - 2.5, 5, 5);
  }
}

// ----- Efeito na barra de quem está com um poder temporário -----
export function drawAura(context, colors, time) {
  start(context, colors, time);
  const p = S.power;
  if (!p || p.spin > 0 || SHARED_POWERS.includes(p.k) || isHidden(p.w)) return;
  const y = p.w ? S.rightY : S.leftY;
  const h = barHeight(p.w);
  const out = p.w ? W - PADDLE_X + 3 : PADDLE_X - 3;
  for (let i = 0; i < 5; i++) {
    const w = 6 + 12 * (0.5 + 0.5 * Math.sin(now * 16 + i * 1.9));
    box(p.w ? out : out - w, y - h / 2 + ((i + 0.5) * h) / 5 - 2, w, 3);
  }
}

// ----- Cartões -----
// Poderes ativos em ordem: { k, w, side, t }. side: 0 esquerda, 1 direita, -1 centro (vale para os dois)
export function activeCards() {
  const cards = Object.entries(S.permanent).map(([k, p]) => ({ k, w: p.w, t: p.t }));
  if (S.power && !(isExtreme() && !(S.power.spin > 0))) cards.push({ ...S.power, main: true });
  for (const c of cards)
    c.side = !c.main && !isPvp() ? 0 : SHARED_POWERS.includes(c.k) && !(c.spin > 0) ? -1 : c.w;
  return cards;
}

// Largura do cartão; sem nome, só o desenho
function cardWidth(c, s, named) {
  ctx.font = logoFont(15 * s);
  return 38 * s + (named ? ctx.measureText(nameOf(c)).width + 26 * s : 0);
}
const nameOf = (c) =>
  c.spin > 0
    ? "Roleta"
    : POWERS[c.k].n + (c.main && c.k === "prev" && c.w && !isPvp() ? " (erra menos)" : "");

function drawCard(c, x, y, s, named, width) {
  const h = 34 * s;
  const age = now - (born[c.id] ?? 0);
  const ending = c.main && !(c.spin > 0) && c.t < 2 && ((c.t * 6) | 0) % 2;
  const acting = {
    some: c.t % 10 < 2,
    apagao: c.t % BLACKOUT.every < BLACKOUT.flash,
    rachada: crackStage(c.w) === 2,
  }[c.k];
  const flash = (age < NEW && ((age * 12) | 0) % 2) || (acting && !c.main);
  slab(x - 3 * s, y - 3 * s, width + 6 * s, h + 6 * s, bg);
  slab(x, y, 46 * s, h, flash || ending ? bg : ink);
  if (flash || ending) {
    slab(x, y, 46 * s, 2.5 * s, ink);
    slab(x, y + h - 2.5 * s, 46 * s, 2.5 * s, ink);
  }
  const cx = x + 23 * s;
  const cy = y + h / 2;
  if (c.spin > 0) reel(c, cx, cy, s);
  else {
    ctx.fillStyle = flash || ending ? ink : bg;
    drawIcon(ctx, c.k, cx, cy, 1.6 * s);
  }
  if (!named) return;
  ctx.font = logoFont(15 * s);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const timed = c.main;
  const ty = y + (timed ? 17 : 23) * s;
  const name = nameOf(c);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ink;
  ctx.fillText(name, x + 51.4 * s, ty + 1.4 * s);
  ctx.globalAlpha = 1;
  ctx.fillText(name, x + 50 * s, ty);
  if (timed) {
    // tempo em 7 pedaços inclinados, um por segundo
    const w = (width - 52 * s) / POWER_TIME;
    const left = c.spin > 0 ? POWER_TIME : c.t;
    for (let i = 0; i < POWER_TIME; i++) {
      ctx.globalAlpha = 0.28;
      slab(x + 48 * s + i * w, y + 23 * s, w - 1.5 * s, 8 * s, ink);
      ctx.globalAlpha = 1;
      const part = clamp(left - i, 0, 1);
      if (part > 0) slab(x + 48 * s + i * w, y + 23 * s, w - 1.5 * s, 8 * s, ink, part);
    }
  }
}
// Roleta: os desenhos passam de cima para baixo e param no sorteado
function reel(c, x, y, s) {
  const spot = c.spin ** 1.6 * 16; // desacelera no fim
  const first = Math.floor(spot);
  const list = c.o?.length ? c.o : [c.k];
  const goal = Math.max(0, list.indexOf(c.k));
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 20 * s, y - 16 * s, 40 * s, 32 * s);
  ctx.clip();
  ctx.fillStyle = bg;
  for (const i of [first, first + 1])
    drawIcon(ctx, list[(goal + i) % list.length], x, y - (i - spot) * 32 * s, 1.6 * s);
  ctx.restore();
}

const cardId = (c) => (c.main ? `${c.k}${c.w}m` : c.k);
export function drawCards(context, colors, time, cssWidth) {
  start(context, colors, time);
  track();
  const cards = activeCards();
  // nunca menor que 11 pixels na tela
  const s = Math.max(1, (11 * W) / (cssWidth || W) / 15);
  for (const c of cards) {
    c.id = cardId(c);
    born[c.id] ??= now;
  }
  for (const id in born) if (!cards.some((c) => c.id === id)) delete born[id];
  const y = H - 34 * s - 14;
  const gap = 8 * s;
  for (const side of [0, 1, -1]) {
    const list = cards.filter((c) => c.side === side);
    if (!list.length) continue;
    const others = new Set(cards.map((c) => c.side)).size;
    const room = (W - 130) / others;
    const total = (names) => list.reduce((n, c, i) => n + cardWidth(c, s, names(c, i)) + gap, -gap);
    // com o espaço curto, só o mais novo mostra o nome
    let named = () => true;
    if (total(named) > room) named = (_, i) => i === list.length - 1;
    if (total(named) > room) named = () => false;
    let x = side === 0 ? 62 : side === 1 ? W - 62 - total(named) : (W - total(named)) / 2;
    list.forEach((c, i) => {
      const width = cardWidth(c, s, named(c, i));
      // espera a ficha chegar
      if (!(flight && flight.id === c.id && now - flight.at < FLY)) drawCard(c, x, y, s, named(c, i), width);
      else [flight.tx, flight.ty] = [x + 23 * s, y + 17 * s];
      x += width + gap;
    });
  }
  drawFlight();
  if (S.golden) drawGolden(cards.length ? y - 46 * s : y, s);
}

// Descobre quando uma ficha foi pega, comparando com o quadro anterior
function track() {
  if (seen && !S.orb && seen.life > 0.1 && (S.power || S.golden)) {
    const p = S.power;
    if (p && seen.k !== "golden" && (p.spin > 0.8 || p.t > POWER_TIME - 0.3))
      flight = { k: seen.k, x: seen.x, y: seen.y, at: now, id: cardId({ ...p, main: true }) };
    burst = { x: seen.x, y: seen.y, at: now };
  }
  seen = S.orb ? { ...S.orb } : null;
}
function drawFlight() {
  if (burst) {
    // estouro em pixels no lugar da ficha
    const k = (now - burst.at) / 0.4;
    if (k >= 1) burst = null;
    else {
      const size = 8 * (1 - k) + 2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const d = 24 + 60 * (1 - (1 - k) ** 2);
        box(burst.x + Math.cos(a) * d - size / 2, burst.y + Math.sin(a) * d - size / 2, size, size);
      }
    }
  }
  if (!flight) return;
  const k = (now - flight.at) / FLY;
  if (k >= 1 || flight.tx === undefined) {
    if (k >= 1) flight = null;
    return;
  }
  const e = k * k * (3 - 2 * k);
  const x = mix(flight.x, flight.tx, e);
  const y = mix(flight.y, flight.ty, e) - Math.sin(k * Math.PI) * 50;
  const dir = flight.tx < flight.x ? 1 : -1;
  streaks(x + dir * 26, y - 10, 90 * Math.sin(k * Math.PI), dir);
  disc(x, y, 8, 1);
  ctx.fillStyle = ink;
  drawIcon(ctx, flight.k, x, y, 2);
}

function drawGolden(y, s) {
  const title = "Golden point";
  const sub = "quem pontuar vence!";
  ctx.font = logoFont(20 * s);
  const w1 = ctx.measureText(title).width;
  ctx.font = `600 ${15 * s}px "Pixelify Sans",monospace`;
  const w = 46 * s + w1 + 18 * s + ctx.measureText(sub).width + 26 * s;
  const x = (W - w) / 2;
  const h = 36 * s;
  const tail = Math.min(60 * s, x - 50); // não chega nas barras
  slab(x - 3 * s, y - 3 * s, w + 6 * s, h + 6 * s, bg);
  slab(x, y, w, h, ink);
  if (tail > 10) streaks(x - 4 * s, y + 7 * s, tail, -1, 3 * s);
  if (tail > 10) streaks(x + w + 2 * s, y + 7 * s, tail, 1, 3 * s);
  ctx.fillStyle = bg;
  drawIcon(ctx, "golden", x + 28 * s, y + h / 2, (1.5 + 0.25 * Math.sin(now * 6)) * s);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(sub, x + 46 * s + w1 + 12 * s, y + 23.5 * s);
  ctx.font = logoFont(20 * s);
  ctx.fillText(title, x + 46 * s, y + 25 * s);
}

function start(context, [i, b], time) {
  ctx = context;
  ink = i;
  bg = b;
  now = time / 1000;
}

// Partida nova: nada de voo ou estouro que sobrou da anterior
export function clearPowerView() {
  seen = flight = burst = null;
}
