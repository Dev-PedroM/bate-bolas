// Tela de escolha do mapa, no DUELO e para quem cria a sala do ONLINE. As regras ficam em game/maps.js.
import { beep } from "../audio.js";
import { MAPS } from "../config.js";
import { chooseMap, currentMap, drawMap, RANDOM } from "../game/maps.js";
import { isPvp } from "../game/rules.js";
import { send } from "../online.js";
import { S } from "../state.js";
import { reducedMotion } from "./confetti.js";
import { drawPreview } from "./stadium.js";
import { $ } from "../utils.js";

const JUMPS = 14; // cartas por onde o sorteio passa antes de parar
const HOLD = 700; // tempo mostrando o mapa sorteado, em milissegundos

const box = $("maps");
const list = $("mp-list");
let picked = RANDOM; // carta marcada
let done = () => {}; // o que fazer depois da escolha
let timers = [];
let drawn = false; // as miniaturas já foram desenhadas?

list.innerHTML = [...Object.entries(MAPS), [RANDOM, "Aleatório"]]
  .map(
    ([k, name]) =>
      `<button type="button" class="hit map" data-map="${k}">${
        k === RANDOM
          ? '<span class="dice" aria-hidden="true">?</span>'
          : '<canvas class="px" aria-hidden="true"></canvas>'
      }<b>${name}</b></button>`,
  )
  .join("");
const cards = [...list.children];

function mark(k) {
  for (const c of cards) c.setAttribute("aria-pressed", c.dataset.map === k);
}

// Uma miniatura por quadro, só na primeira vez, para a tela abrir na hora
function drawPreviews() {
  if (drawn) return;
  drawn = true;
  const wait = cards.filter((c) => c.dataset.map !== RANDOM);
  const next = () => {
    const card = wait.shift();
    if (!card) return;
    drawPreview(card.dataset.map, card.querySelector("canvas"));
    requestAnimationFrame(next);
  };
  next();
}

const spinning = () => timers.length > 0;
function stopSpin() {
  timers.forEach(clearTimeout);
  timers = [];
  box.classList.remove("spin");
  $("mp-ok").disabled = false;
}

// ok: texto do botão; then: chamada depois da escolha, com o mapa já valendo
export function openMaps(ok, then) {
  stopSpin();
  done = then;
  picked = S.mapPick;
  mark(picked);
  $("mp-ok").textContent = ok;
  $("mp-say").textContent = "";
  box.showModal();
  cards.find((c) => c.dataset.map === picked).focus();
  drawPreviews();
}

function finish(map) {
  chooseMap(picked, map);
  box.close();
  showMapButton();
  done();
}

// Sorteio: a marca pula de carta em carta, cada vez mais devagar, até parar no mapa que saiu
function spin() {
  const map = drawMap();
  const names = Object.keys(MAPS);
  const jumps = reducedMotion.matches ? 0 : JUMPS;
  box.classList.add("spin");
  $("mp-ok").disabled = true;
  let at = 0;
  for (let i = 0; i < jumps; i++) {
    const k = names[(names.indexOf(map) + 1 + i + names.length * 2 - (jumps % names.length)) % names.length];
    timers.push(
      setTimeout(() => {
        mark(k);
        beep(500 + i * 25, 0.03);
      }, at),
    );
    at += 45 + i * 11;
  }
  timers.push(
    setTimeout(() => {
      mark(map);
      $("mp-say").textContent = `Saiu: ${MAPS[map]}`;
      cards.find((c) => c.dataset.map === map).scrollIntoView?.({ block: "nearest" });
      beep(880, 0.15);
    }, at),
    setTimeout(() => finish(map), at + HOLD),
  );
}

function confirm() {
  if (spinning()) return;
  if (picked === RANDOM) spin();
  else finish(picked);
}

function select(card) {
  if (!card || spinning()) return;
  picked = card.dataset.map;
  mark(picked);
}
list.onclick = (e) => select(e.target.closest("button"));
list.ondblclick = (e) => e.target.closest("button") && confirm();
// as setas andam pelas cartas, como num fliperama
list.onkeydown = (e) => {
  const columns = getComputedStyle(list).gridTemplateColumns.split(" ").length;
  const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[e.key];
  const i = cards.indexOf(document.activeElement);
  if (!move || i < 0 || spinning()) return;
  e.preventDefault();
  const card = cards[i + move];
  card?.focus();
  select(card);
};
$("mp-ok").onclick = confirm;
$("mp-x").onclick = () => {
  stopSpin();
  box.close();
};
box.addEventListener("close", stopSpin);

// ----- Botão embaixo da quadra, para trocar entre uma partida e outra -----
export function showMapButton() {
  const b = $("mapsw");
  b.hidden = !isPvp() || S.net?.my === 1;
  const name = MAPS[currentMap()];
  b.textContent = `Mapa: ${S.mapPick === RANDOM ? `aleatório (${name})` : name}`;
}
$("mapsw").onclick = () => openMaps("Usar este mapa", () => send({ t: "map", map: S.map }));
