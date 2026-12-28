// Tela de derrota da campanha. O desenho fica em defeat-scene.js e a música, em derrota() de music-campaign.js.
// Contra os quatro primeiros, a campanha recomeça; contra o JOSÉLIO, dá para tentar de novo dali mesmo.
import { S } from "../state.js";
import { beep, rumble } from "../audio.js";
import { rebirth } from "../game/acts.js";
import { heard, restartMusic } from "../music.js";
import { $, clamp } from "../utils.js";
import { reducedMotion } from "./confetti.js";
import { defeatView, renderDefeat, T } from "./defeat-scene.js";
import { brush, textWidth } from "./letters.js";
import { restartCampaign } from "./confirm.js";
import { strikes, tempestade } from "./scenery-storm.js";
import { enterMode, showScreen } from "./screens.js";
import { drawBall } from "./title-scene.js";

const RED = { ink: "#e8152b", shade: "#5c0a14" }; // GAME OVER
const FINE = 3; // a chuva usa pixels 3 vezes menores que os da cena
const canvas = $("lost-scene");
const ctx = canvas.getContext("2d");
const small = document.createElement("canvas");
const smallCtx = small.getContext("2d");
const ui = $("lost-ui");
const uiCtx = ui.getContext("2d");
const { rect, word, stripe, bar } = brush(uiCtx);

let view, image;
let startedAt = 0;
let lastPaint = 0;
let running = false;
let lit = false; // o refletor já estalou
let struck = 0; // último raio que já ganhou trovão
let roar = Infinity; // e quando o trovão dele chega
let u, uw, uh; // tamanho do pixel e da grade do menu
let L = {}; // onde fica cada item do menu, na grade
let active = "l-again";
let ballY = null;
const on = {}; // quanto cada item está aceso, de 0 a 1

const boss = () => !!S.lost?.boss;
// contra o JOSÉLIO dá para tentar de novo dali mesmo, e recomeçar tudo vira uma escolha
const items = () => [
  ["l-again", boss() ? "Tentar novamente" : "Reiniciar campanha"],
  ...(boss() ? [["l-restart", "Reiniciar campanha"]] : []),
  ["l-home", "Menu"],
];
const clock = () => (performance.now() - startedAt) / 1000;

function resize() {
  view = defeatView(innerWidth, innerHeight, boss());
  small.width = view.gw;
  small.height = view.gh;
  canvas.width = view.gw * FINE;
  canvas.height = view.gh * FINE;
  canvas.style.width = `${view.gw * view.cell}px`;
  canvas.style.height = `${view.gh * view.cell}px`;
  image = smallCtx.createImageData(view.gw, view.gh);
  lastPaint = 0;
  layout();
}

// O menu usa meio pixel da cena e encolhe um pouco se a tela for estreita, para caber tudo
function layout() {
  const { cell, portrait, cup, floor } = view;
  const from = portrait ? 0 : (cup + 21) * cell;
  const list = items();
  const widest = Math.max(...list.map(([, label]) => textWidth(label.toUpperCase(), 1)));
  u = Math.min(cell / 2, (innerWidth - from) / (widest + 62));
  uw = Math.ceil(innerWidth / u);
  uh = Math.ceil(innerHeight / u);
  ui.width = uw;
  ui.height = uh;
  ui.style.width = `${uw * u}px`;
  ui.style.height = `${uh * u}px`;
  const left = from / u + 10;
  const width = uw - 8 - left;
  let size = 4;
  while (size > 1 && textWidth("GAME OVER", size) + size * 3 + 4 > width) size--;
  const row = 27;
  const total = 7 * size + 12 + 7 + 18 + list.length * (row + 6) - 6;
  const top = portrait ? ((floor + 12) * cell) / u + 6 : Math.max(8, Math.round((uh - total) / 2));
  let y = top;
  L = { left, size, wall: from / u };
  L.title = { x: portrait ? Math.round((uw - textWidth("GAME OVER", size)) / 2) - size : left + 6, y };
  y += 7 * size + 12;
  L.by = { x: left + 26, y };
  y += 7 + 18;
  for (const [id] of list) {
    L[id] = { x: left + 26, y, h: row };
    Object.assign($(id).style, {
      left: `${left * u}px`,
      top: `${y * u}px`,
      width: `${(uw - left) * u}px`,
      height: `${row * u}px`,
    });
    y += row + 6;
  }
}

// O cenário do JOSÉLIO, sem partida: ninguém pontua, nada desaba, chove sem parar
const mood = () => ({
  heard: (...voices) => heard(performance.now() / 1000, ...voices),
  hype: 0,
  scorer: 0,
  calm: reducedMotion.matches,
  since: () => -1,
  struck: () => -1,
  thunder: 99,
  strike: 99,
  won: -1,
  hush: false,
  rain: clamp(clock() / 2, 0, 1),
});

function paint(t) {
  const m = mood();
  renderDefeat(t, view, m);
  const { gw, back, front, portrait, cup } = view;
  const d = image.data;
  for (let i = 0; i < front.length; i++) {
    let v = front[i] >= 0 ? front[i] : back[i];
    // atrás do menu, o cenário escurece para as letras se destacarem
    if (front[i] < 0 && !portrait && boss()) v *= 1 - 0.6 * clamp(((i % gw) - cup - 18) / 22, 0, 1);
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(v, 0, 1) * 255;
    d[i * 4 + 3] = 255;
  }
  smallCtx.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  if (boss()) tempestade.over(ctx, canvas.width, canvas.height, performance.now() / 1000, m);
}

// Entrada de cada item: vem da direita e para, com um pequeno passo a mais
const slide = (t, at, length = 0.42) => {
  const k = 1 - clamp((t - at) / length, 0, 1);
  return k ** 3 * (1 - (1 - k) * 0.4);
};

function item(id, label, t, at, dt) {
  const p = L[id];
  const k = (on[id] = clamp((on[id] ?? 0) + (active === id ? dt : -dt) * 7, 0, 1));
  const x = p.x + slide(t, at) * (uw - p.x + 40) + k * 5;
  const width = textWidth(label, 1);
  const middle = p.y + (p.h >> 1);
  if (k > 0.02) bar(x, p.y + 2, (uw - x + 12) * k, p.h - 5, 1, t, p.y, k);
  else {
    const wave = Math.sin(t * 2 + p.y) * 2;
    stripe(x - 12 + wave, middle - 4, 13, 2);
    stripe(x - 6 - wave, middle + 1, 8, 2);
    const right = x + 8 + width + 9;
    stripe(right + 4, middle - 5, uw - right, 2);
    stripe(right + 2 + wave, middle, (uw - right) * 0.55, 2);
    stripe(right - wave, middle + 5, (uw - right) * 0.3, 2);
  }
  word(label, x + 8, p.y + Math.floor((p.h - 7) / 2), 1, k > 0.5 ? { ink: 0, shade: 0.62, edge: false } : {});
  return { x, y: middle };
}

function paintMenu(t, dt) {
  uiCtx.clearRect(0, 0, uw, uh);
  const { title, by, size } = L;
  // GAME OVER cai no lugar, letra por letra
  let x = title.x;
  [..."GAME OVER"].forEach((letter, i) => {
    const fall = clamp((t - i * 0.07) / 0.3, 0, 1);
    if (fall > 0) word(letter, x, title.y - (1 - fall) ** 2 * (title.y + 40), size, RED);
    x += textWidth(letter, size) + size;
  });
  const name = `${S.lost?.name ?? "O OPONENTE"} VENCEU`.toUpperCase();
  const side = slide(t, 0.6) * (uw + 20);
  word(name, by.x + side, by.y, 1, { ink: 0.75, shade: 0.3 });
  const after = by.x + side + textWidth(name, 1) + 10;
  stripe(after, by.y + 1, uw - after, 2, 0.6);
  stripe(after - 2, by.y + 5, (uw - after) * 0.5, 2, 0.6);
  const drawn = items().map(([id, label], i) => [id, item(id, label.toUpperCase(), t, 0.8 + i * 0.1, dt)]);
  const now = drawn.find(([id]) => id === active)[1];
  ballY = ballY === null ? now.y : ballY + (now.y - ballY) * Math.min(1, dt * 16);
  if (t > 1.1)
    drawBall(
      (a, b, v) => rect(a, b, 1, 1, v),
      Math.round(now.x - 14) + 0.5,
      Math.round(ballY) + 0.5,
      8,
      t * 5,
    );
}

function frame() {
  if (S.screen !== "lost") {
    running = false;
    return;
  }
  requestAnimationFrame(frame);
  const now = performance.now();
  if (now - lastPaint < 33) return;
  const dt = Math.min(0.1, (now - lastPaint) / 1000);
  lastPaint = now;
  const t = clock();
  if (!lit && t >= T.luz) {
    lit = true;
    beep(70, 0.12); // o refletor liga
  }
  if (t >= T.menu && $("lost").dataset.step !== "menu") {
    $("lost").dataset.step = "menu";
    $("l-again").focus({ preventScroll: true });
  }
  paint(t);
  if (strikes() !== struck) {
    struck = strikes();
    roar = now + 500; // o som chega um pouco depois do clarão
  }
  if (now >= roar) {
    roar = Infinity;
    rumble();
  }
  if (t >= T.menu) paintMenu(t - T.menu, dt);
}

export function startDefeat() {
  $("lost").dataset.step = "cena";
  $("l-restart").hidden = !boss();
  for (const [id, label] of items()) $(id).textContent = label;
  $("lost-title").textContent = `Game over: ${S.lost?.name ?? "o oponente"} venceu`;
  $("lost-scene").setAttribute(
    "aria-label",
    `O jogador de joelhos, de cabeça baixa, diante do troféu no alto de um pedestal iluminado${boss() ? ", com ruínas, montanhas e tempestade ao fundo" : ""}`,
  );
  active = "l-again";
  ballY = null;
  lit = false;
  struck = strikes();
  roar = Infinity;
  for (const id in on) on[id] = 0;
  startedAt = performance.now();
  resize();
  restartMusic();
  if (!running) {
    running = true;
    requestAnimationFrame(frame);
  }
}

// Um toque ou uma tecla adianta a cena até o menu
function hurry() {
  if (S.screen !== "lost" || $("lost").dataset.step !== "cena" || clock() < 0.6) return;
  startedAt = Math.min(startedAt, performance.now() - (T.menu - 0.05) * 1000);
}
$("lost").addEventListener("pointerdown", hurry);
addEventListener("keydown", (e) => {
  if ([" ", "Enter", "Escape"].includes(e.key) && !e.repeat) hurry();
});
addEventListener("resize", () => S.screen === "lost" && resize());

for (const id of ["l-again", "l-restart", "l-home"])
  for (const type of ["pointerenter", "focus", "pointerdown"])
    $(id).addEventListener(type, () => (active = id));
const restart = () => restartCampaign(() => enterMode("camp"));
$("l-again").onclick = () => (boss() ? rebirth() : restart());
$("l-restart").onclick = restart;
$("l-home").onclick = () => showScreen("home");
