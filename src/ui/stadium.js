// Fundo das telas de jogo, atrás da quadra: o estádio ou, na campanha, o cenário do oponente (scenery.js).
// A opacidade do estádio fica em #stadium, no game.css.
import { GOAL, OPPONENTS } from "../config.js";
import { S } from "../state.js";
import { beatsAt, heard } from "../music.js";
import { reducedMotion } from "./confetti.js";
import { makeSheet } from "./scenery-kit.js";
import { SCENES } from "./scenery.js";
import { $ } from "../utils.js";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x, y, v) => v > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;

// O ponto (x, y) da grade w por h é aceso? Os holofotes acompanham as bordas da janela
export function stadiumPixel(x, y, w, h) {
  const top = Math.round(h * 0.46);
  const floor = top + 6 * Math.max(1, Math.round((h * 0.28) / 6)); // só fileiras inteiras
  const edge = Math.min(x, w - 1 - x);
  if (edge >= 6 && edge <= 23 && y >= 5 && y <= 14) return (edge - 6) % 6 !== 5 && (y - 5) % 5 !== 4;
  if (edge >= 13 && edge <= 15 && y > 14 && y < top) return true;
  if (y >= top && y < floor) {
    // torcida: cabeças e ombros em fileiras, com alguns braços levantados
    const row = Math.floor((y - top) / 6);
    const j = (y - top) % 6;
    const shifted = x + (row % 2 ? 3 : 0);
    const n = Math.floor(shifted / 6);
    const i = shifted % 6;
    const kind = (n * 37 + row * 71 + n * n * 13) % 11;
    if (kind === 0) return false;
    if (j < 3) return (i >= 2 && i <= 4 && j > 0) || (kind > 7 && i === 0);
    return i >= 1 ? (kind % 3 === 0 ? (x + y) % 2 === 0 : j < 5) : kind > 7 && j === 3;
  }
  if (y === floor + 1 || y === floor + 2) return true;
  if (y > floor + 2) return Math.abs(x - (w - 1) / 2) < 1 || dither(x, y, 0.12);
  // fachos de luz
  const dx = edge - 14;
  const dy = y - 9;
  return dy > 0 && dx > 0 && dx / dy > 0.9 && dx / dy < 3.4 && dither(x, y, 0.22);
}

let ink = "#fff";

function drawStadium() {
  const canvas = $("stadium");
  canvas.classList.remove("scene");
  const cell = Math.max(3, Math.min(innerWidth / 100, innerHeight / 95));
  const w = (canvas.width = Math.ceil(innerWidth / cell) || 1);
  const h = (canvas.height = Math.ceil(innerHeight / cell) || 1);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = ink;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (stadiumPixel(x, y, w, h)) ctx.fillRect(x, y, 1, 1);
}

// Acompanha as cores do modo: extremo e golden point
export function tintStadium(color) {
  if (color === ink) return;
  ink = color;
  if (!scene) drawStadium();
}

// ----- Cenários da campanha -----
const FPS = 20;
const STRENGTH = 1.6; // força dos cenários: aumente para o fundo aparecer mais
const BRIGHTEST = 0.82; // teto dos tons, para a bola continuar a coisa mais clara da tela
let scene = null; // nome do cenário na tela, ou null para o estádio
let sheet, still, image;
let last = 0;
let seen = [0, 0]; // placar do quadro anterior
let scored = -9; // quando saiu o último ponto
let scorer = 0; // e de quem foi
let reached = []; // quando o jogador chegou a cada ponto
let ended = -1; // quando a partida acabou

// S.rival só muda quando o oponente se apresenta, para o cenário não entregar quem vem depois
const chooseScene = () => (S.screen === "game" && S.mode === "camp" && SCENES[S.rival] ? S.rival : null);

function forget() {
  seen = [0, 0];
  scored = -9;
  reached = [];
  ended = -1;
}

function openScene() {
  const canvas = $("stadium");
  if (!scene) return drawStadium();
  const portrait = innerWidth < innerHeight;
  const cell = Math.max(2, portrait ? innerWidth / 110 : innerHeight / 122);
  sheet = makeSheet(Math.ceil(innerWidth / cell), Math.ceil(innerHeight / cell));
  canvas.width = sheet.w;
  canvas.height = sheet.h;
  canvas.classList.add("scene");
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
  // na vitória, S.stage já aponta para o próximo oponente; na derrota, voltou a 0
  const won = ended >= 0 && S.stage > OPPONENTS.findIndex((o) => o.m === scene);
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
    since: (p) => (reached[p] === undefined ? -1 : t - reached[p]), // segundos desde o ponto p do jogador, ou -1
    won: won ? t - ended : -1, // segundos desde a vitória do jogador, ou -1
    winner: ended < 0 ? undefined : won ? 0 : 1,
    up: hype > 0,
    jump: (id, size) =>
      still
        ? 0
        : Math.round(Math.max(0, Math.sin(t * (hype ? 13 : 3.2) + id * 2.4)) * (hype ? size : size * 0.4)),
  };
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
  SCENES[scene].live(sheet, t, mood(t));
  const d = image.data;
  for (let i = 0; i < sheet.buf.length; i++) {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255;
    d[i * 4 + 3] = Math.min(BRIGHTEST, sheet.buf[i] * STRENGTH) * 255;
  }
  $("stadium").getContext("2d").putImageData(image, 0, 0);
}

drawStadium();
requestAnimationFrame(frame);
addEventListener("resize", openScene);
