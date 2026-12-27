// Fim da campanha: um clarão, a barra de quem perdeu explode, a tela treme e escurece em cascata, e só então entra a
// cena do campeão (champion.js) ou, se quem perdeu foi o jogador, a da derrota (defeat.js). Tudo é desenhado num canvas de pixels grandes, por cima da tela do jogo.
import { S } from "../state.js";
import { boom } from "../audio.js";
import { PADDLE_W, PADDLE_X, W } from "../config.js";
import { barHeight } from "../game/rules.js";
import { reducedMotion } from "./confetti.js";
import { canvas as court } from "./render.js";
import { showScreen } from "./screens.js";
import { $, clamp } from "../utils.js";

// Tempos em segundos: fim do clarão, do tremor e do anel; começo e fim da cascata; entrada da cena do campeão
export const T = { clarao: 0.7, tremor: 0.65, anel: 0.6, cascata: 1.15, preto: 2.75, fim: 3 };
const SHAKE = 9; // tremor máximo, em pixels da tela
const CALM = { clarao: 0.6, tremor: 0.4 }; // quanto sobra deles para quem pede menos movimento no aparelho
const TILE = 8; // largura de cada coluna da cascata, em pixels do desenho
const DROP = 0.75; // segundos que uma coluna leva para descer

const canvas = $("blast");
const ctx = canvas.getContext("2d");
const hash = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

let running = false;
let startedAt = 0;
let last = 0;
let musicFrom = 0; // o valor de S.musicFrom antes do silêncio
let cell = 4; // pixels da tela em cada pixel do desenho
let origin = { x: 0, y: 0 };
let bits = [];

function resize() {
  canvas.width = Math.ceil(innerWidth / cell);
  canvas.height = Math.ceil(innerHeight / cell);
  canvas.style.width = `${canvas.width * cell}px`;
  canvas.style.height = `${canvas.height * cell}px`;
}

// Cada pedacinho da barra vira uma partícula, e a explosão solta faíscas a mais
function breakBar() {
  const r = court.getBoundingClientRect();
  const k = r.width / W || 1;
  cell = Math.max(2, Math.round(r.width / 270));
  resize();
  const side = S.blownSide;
  const left = (r.left + (side ? W - PADDLE_X - PADDLE_W : PADDLE_X) * k) / cell;
  const width = Math.max(2, Math.round((PADDLE_W * k) / cell));
  const height = Math.max(8, Math.round((barHeight(side) * k) / cell));
  const top = (r.top + (side ? S.rightY : S.leftY) * k) / cell - height / 2;
  origin = { x: left + width / 2, y: top + height / 2 };
  const speed = Math.max(120, r.width / cell) * 0.9; // atravessa a quadra em qualquer tamanho de tela
  const throwBit = (x, y, angle, force, size) =>
    bits.push({
      x,
      y,
      vx: Math.cos(angle) * force * speed,
      vy: Math.sin(angle) * force * speed,
      size,
      life: 0.9 + Math.random() * 1.3,
      age: 0,
    });
  bits = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const angle = Math.atan2(y - height / 2, (x + 0.5 - width / 2) * 5) + (Math.random() - 0.5) * 1.6;
      throwBit(left + x, top + y, angle, 0.15 + Math.random() ** 2 * 1.1, Math.random() < 0.3 ? 2 : 1);
    }
  // a maior parte das faíscas vai para o meio da quadra, onde dá para ver
  for (let i = 0; i < 110; i++) {
    const angle =
      Math.random() < 0.7 ? (side ? Math.PI : 0) + (Math.random() - 0.5) * 2.6 : Math.random() * 6.3;
    throwBit(origin.x, origin.y, angle, 0.3 + Math.random() * 1.3, 1 + ((Math.random() * 3) | 0));
  }
}

function moveBits(dt) {
  for (const b of bits) {
    b.age += dt;
    b.vx *= Math.exp(-dt * 1.7);
    b.vy = b.vy * Math.exp(-dt * 1.7) + 90 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  bits = bits.filter((b) => b.age < b.life);
}

// Quanto da coluna x já está preto no instante t, de 0 a 1: começa em cima da barra e se espalha para os lados
export function cascade(x, t, w, from) {
  const far = Math.abs(x - from) / Math.max(from, w - from, 1);
  const spread = T.preto - T.cascata - DROP;
  const start = T.cascata + spread * (far * 0.7 + hash(x) * 0.3);
  return clamp((t - start) / DROP, 0, 1) ** 1.6;
}

function paint(t, calm) {
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fff";
  for (const b of bits) {
    const left = 1 - b.age / b.life;
    if (left < 0.3 && ((b.age * 22) | 0) % 2) continue; // pisca antes de sumir
    ctx.globalAlpha = 0.45 + left * 0.55;
    const s = left < 0.4 ? 1 : b.size;
    ctx.fillRect(Math.round(b.x), Math.round(b.y), s, s);
  }
  // anel de impacto
  if (t < T.anel) {
    const u = t / T.anel;
    const r = Math.max(w, h) * 0.42 * (1 - (1 - u) ** 3);
    const s = Math.max(1, Math.round(4 * (1 - u)));
    ctx.globalAlpha = 0.8 * (1 - u);
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      ctx.fillRect(Math.round(origin.x + Math.cos(a) * r), Math.round(origin.y + Math.sin(a) * r), s, s);
    }
  }
  // clarão: um só, cheio no começo; com menos movimento, mais fraco
  if (t < T.clarao) {
    ctx.globalAlpha = (calm ? CALM.clarao : 1) * (1 - clamp((t - 0.12) / (T.clarao - 0.12), 0, 1)) ** 1.5;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalAlpha = 1;
  if (t < T.cascata) return;
  // cascata: colunas pretas descem, com pingos na frente
  ctx.fillStyle = "#000";
  const columns = Math.ceil(w / TILE);
  const from = clamp(Math.floor(origin.x / TILE), 0, columns - 1);
  const drip = TILE * 3;
  for (let c = 0; c < columns; c++) {
    const done = cascade(c, t, columns, from);
    if (!done) continue;
    const y = Math.floor(done * (h + drip)) - drip;
    if (y > 0) ctx.fillRect(c * TILE, 0, TILE, y);
    for (let x = 0; x < TILE; x += 2)
      ctx.fillRect(c * TILE + x, 0, 2, Math.max(0, y + Math.round(hash(c * 9 + x) * drip)));
  }
}

function shake(t, calm) {
  const force = (calm ? CALM.tremor : 1) * SHAKE * Math.max(0, 1 - t / T.tremor) ** 1.5;
  const small = Math.min(1, innerWidth / 900 + 0.25); // no celular treme menos
  const move = (n) => `${Math.round((hash(Math.floor(t * 40) + n) * 2 - 1) * force * small)}px`;
  $("area").style.setProperty("--shake", force ? `${move(1)} ${move(500)}` : "0 0");
}

// Encerra a sequência e devolve tudo como estava
function stop() {
  running = false;
  bits = [];
  canvas.hidden = true;
  S.blown = false;
  S.musicFrom = musicFrom;
  $("area").classList.remove("blast");
}

function frame() {
  if (!running) return;
  // alguém saiu pelo Menu no meio
  if (S.screen !== "game" || S.phase !== "end") return stop();
  const now = performance.now();
  const t = (now - startedAt) / 1000;
  if (t >= T.fim) {
    stop();
    showScreen(S.blownSide ? "champ" : "lost");
    return;
  }
  requestAnimationFrame(frame);
  moveBits(Math.min(0.05, (now - last) / 1000));
  last = now;
  shake(t, reducedMotion.matches);
  paint(t, reducedMotion.matches);
}

// side: de quem é a barra que explode, 0 (jogador) ou 1 (oponente)
export function startFinale(side = 1) {
  if (running) stop();
  running = true;
  S.blownSide = side;
  S.blown = true; // render.js para de desenhar a barra
  S.playAction = () => {}; // o espaço não começa outra partida no meio da cena
  $("pause").disabled = true;
  musicFrom = S.musicFrom;
  S.musicFrom = Infinity; // silêncio até a música da próxima cena
  breakBar();
  boom();
  canvas.hidden = false;
  $("area").classList.add("blast");
  startedAt = last = performance.now();
  frame();
}
addEventListener("resize", () => running && resize());
