// Fundo das partidas, atrás da quadra: escolhe o cenário (scenery.js) e conta a ele como vai o jogo.
// A opacidade é escolhida na barra Fundo da tela de jogo e guardada em cada aparelho.
import { GOAL } from "../config.js";
import { S } from "../state.js";
import { beatsAt, heard } from "../music.js";
import { reducedMotion } from "./confetti.js";
import { makeSheet } from "./scenery-kit.js";
import { SCENES } from "./scenery.js";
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
  return S.mode === "pvp" ? "arena" : "treino"; // o ONLINE também é pvp
}

function forget() {
  seen = [0, 0];
  scored = -9;
  reached = [];
  ended = -1;
}

function openScene() {
  const canvas = $("stadium");
  if (!scene) return;
  const portrait = innerWidth < innerHeight;
  const cell = Math.max(2, portrait ? innerWidth / 110 : innerHeight / 122);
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
  const won = ended >= 0 && S.winner === 0;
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
    winner: ended < 0 ? undefined : S.winner,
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
  const canvas = $("stadium");
  const ctx = canvas.getContext("2d");
  if (!small) return ctx.putImageData(image, 0, 0);
  small.getContext("2d").putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  SCENES[scene].over(ctx, canvas.width, canvas.height, t);
}

requestAnimationFrame(frame);
addEventListener("resize", openScene);

// ----- Opacidade do fundo -----
export const OPACITY = 25; // % de fábrica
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
