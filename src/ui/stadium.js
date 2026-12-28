// Fundo das partidas, atrás da quadra: escolhe o cenário (scenery.js) e conta a ele como vai o jogo.
// A opacidade é escolhida na barra Fundo da tela de jogo e guardada em cada aparelho.
import { GOAL } from "../config.js";
import { S } from "../state.js";
import { isFalling, isMuted } from "../game/acts.js";
import { beatsAt, heard } from "../music.js";
import { reducedMotion } from "./confetti.js";
import { makeSheet } from "./scenery-kit.js";
import { SCENES } from "./scenery.js";
import { currentMap } from "../game/maps.js";
import { $, clamp, load, save } from "../utils.js";

const FPS = 20;
const STRENGTH = 1.6; // força dos cenários: aumente para o fundo aparecer mais
const BRIGHTEST = 0.82; // teto dos tons, para a bola continuar a coisa mais clara da tela
let scene = null; // nome do cenário na tela, ou null fora das partidas
let sheet, still, image;
let small; // desenho em pixels grandes, para os cenários que põem uma camada fina por cima
let last = 0;
let seen = [0, 0]; // placar do quadro anterior
let scored = -9; // quando saiu o último ponto
let scorer = 0; // e de quem foi
let reached = []; // quando o jogador chegou a cada ponto
let ended = -1; // quando a partida acabou

// S.rival só muda quando o oponente se apresenta, para o cenário não entregar quem vem depois
export function chooseScene() {
  if (S.screen !== "game") return null;
  if (S.mode === "camp") return SCENES[S.rival] ? S.rival : null;
  return S.mode === "pvp" ? currentMap() : "treino"; // o ONLINE também é pvp
}

function forget() {
  seen = [0, 0];
  scored = -9;
  reached = [];
  ended = -1;
}

// Tamanho do pixel do cenário numa janela de w por h. free: espaço livre de cada lado da quadra, no computador. Em tela
// cheia a quadra cresce mais do que os lados: o desenho encolhe junto, para ela não cobrir o que fica ali
const SIDE = 52; // colunas do cenário que precisam caber de cada lado
const MOST_ROWS = 175; // e até quantas linhas ele pode ter por causa disso
const desktop = matchMedia("(min-width: 1100px) and (min-height: 600px) and (min-aspect-ratio: 5/4)"); // o mesmo de skin.css
export function sceneCell(w, h, free = Infinity) {
  const cell = w < h ? w / 110 : Math.max(h / MOST_ROWS, Math.min(h / 122, free / SIDE));
  return Math.max(2, cell);
}

function openScene() {
  const canvas = $("stadium");
  if (!scene) return;
  const free = desktop.matches ? (innerWidth - $("court").getBoundingClientRect().width) / 2 : Infinity;
  const cell = sceneCell(innerWidth, innerHeight, free);
  sheet = makeSheet(Math.ceil(innerWidth / cell), Math.ceil(innerHeight / cell));
  const { fine = 1 } = SCENES[scene];
  canvas.width = sheet.w * fine;
  canvas.height = sheet.h * fine;
  small = null;
  if (fine > 1) {
    small = document.createElement("canvas");
    small.width = sheet.w;
    small.height = sheet.h;
  }
  SCENES[scene].still(sheet);
  still = sheet.buf.slice();
  image = canvas.getContext("2d").createImageData(sheet.w, sheet.h);
}

// O clima da partida: o que a torcida, as luzes e as pinturas precisam saber
function mood(t) {
  if (S.score[0] < seen[0] || S.score[1] < seen[1]) forget(); // partida nova
  for (const i of [0, 1])
    if (S.score[i] > seen[i]) {
      scored = t;
      scorer = i;
    }
  for (let p = seen[0] + 1; p <= S.score[0]; p++) reached[p] = t;
  seen = [...S.score];
  if (S.phase !== "end") ended = -1;
  else if (ended < 0) ended = t;
  const won = ended >= 0 && S.winner === 0 && !S.fake; // na vitória falsa, nada desaba
  const hype = Math.max(0, 1 - (t - scored) / 1.8);
  // match point: ninguém se mexe
  const still = S.phase === "play" && !hype && (S.golden || Math.max(...S.score) >= GOAL - 1);
  const beats = beatsAt(t);
  return {
    beats,
    beat: (1 - (beats % 1)) ** 2, // 1 no tempo, 0 logo antes do próximo
    heard: (...voices) => heard(t, ...voices),
    hype,
    scorer,
    still,
    calm: reducedMotion.matches,
    score: S.score,
    damage: Math.min(1, S.score[0] / GOAL),
    // segundos desde o ponto p do jogador, ou -1; na luta em fases, o cenário só desaba na última
    since: (p) => (reached[p] === undefined || (S.act && !isFalling()) ? -1 : t - reached[p]),
    struck: (p) => (reached[p] === undefined ? -1 : t - reached[p]),
    // na luta em fases, a chuva só começa com o raio que traz a segunda
    rain: S.act === 1 ? 0 : clamp((t - S.thunderAt / 1000) / 1.6, 0.15, 1),
    hush: isMuted() || S.cut?.kind === "queda", // nas passagens, nenhum raio além do que muda de fase
    thunder: t - S.thunderAt / 1000, // segundos desde o raio que muda de fase
    strike: t - S.strikeAt / 1000, // e desde o último raio do Apagão
    won: won ? t - ended : -1, // segundos desde a vitória do jogador, ou -1
    winner: ended < 0 ? undefined : S.winner,
    up: hype > 0,
    jump: (id, size) =>
      still
        ? 0
        : Math.round(Math.max(0, Math.sin(t * (hype ? 13 : 3.2) + id * 2.4)) * (hype ? size : size * 0.4)),
  };
}

// Pinta os tons da folha num contexto do mesmo tamanho
function paint(ctx, from, image) {
  const d = image.data;
  for (let i = 0; i < from.buf.length; i++) {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255;
    d[i * 4 + 3] = Math.min(BRIGHTEST, from.buf[i] * STRENGTH) * 255;
  }
  ctx.putImageData(image, 0, 0);
}

// Miniatura de um cenário, parada no começo da partida, com a quadra no meio
const CALM = {
  beats: 0,
  beat: 0.7,
  heard: () => ({ age: 99, n: 60 }),
  hype: 0,
  scorer: 0,
  still: false,
  calm: true,
  score: [0, 0],
  damage: 0,
  since: () => -1,
  struck: () => -1,
  thunder: 99,
  strike: 99,
  won: -1,
  winner: undefined,
  up: false,
  jump: () => 0,
};
export function drawPreview(name, canvas) {
  const s = makeSheet(192, 108);
  SCENES[name].still(s);
  SCENES[name].live(s, performance.now() / 1000, CALM);
  canvas.width = s.w;
  canvas.height = s.h;
  const ctx = canvas.getContext("2d");
  paint(ctx, s, ctx.createImageData(s.w, s.h));
  const [w, h] = [80, 50];
  const [x, y] = [(s.w - w) / 2, 26];
  ctx.fillStyle = "#fff";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = "#000";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#fff";
  for (let j = 2; j < h; j += 5) ctx.fillRect(s.w / 2, y + j, 1, 3);
  ctx.fillRect(x + 3, y + 18, 1, 11);
  ctx.fillRect(x + w - 4, y + 24, 1, 11);
  ctx.fillRect(x + 52, y + 15, 2, 2);
  openScene(); // os cenários guardam peças entre os quadros: refaz as do que está na tela
}

function frame(now) {
  requestAnimationFrame(frame);
  const wanted = chooseScene();
  if (wanted !== scene) {
    scene = wanted;
    forget();
    openScene();
  }
  if (!scene || now - last < 1000 / FPS) return;
  last = now;
  const t = now / 1000;
  sheet.buf.set(still);
  const m = mood(t);
  SCENES[scene].live(sheet, t, m);
  const canvas = $("stadium");
  const ctx = canvas.getContext("2d");
  if (!small) return paint(ctx, sheet, image);
  paint(small.getContext("2d"), sheet, image);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  SCENES[scene].over(ctx, canvas.width, canvas.height, t, m);
}

requestAnimationFrame(frame);
addEventListener("resize", openScene);

// ----- Opacidade do fundo -----
export const OPACITY = 30; // % de fábrica
export const validOpacity = (v) => (Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : OPACITY);

function showOpacity(v) {
  $("opac").value = v;
  $("opac-v").textContent = `${v}%`;
  $("stadium").style.opacity = v / 100;
}
$("opac").oninput = () => {
  const v = validOpacity(Number($("opac").value));
  save("bb-opac", v);
  showOpacity(v);
};
showOpacity(validOpacity(load("bb-opac", OPACITY)));
