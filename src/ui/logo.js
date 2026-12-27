// Logo pequena do topo da tela de jogo: o mesmo letreiro da abertura, com a bola parada no lugar do O.
import { $ } from "../utils.js";
import { BALL_SLOT, logoTones } from "./title-scene.js";

const TOP = 9; // primeira linha do letreiro
const ROWS = 34;
const FULL = { x: 10, w: 137 }; // com as linhas de velocidade
const SHORT = { x: 42, w: 88 }; // só as letras, para telas estreitas
const NARROW = 580;

// As linhas saem à direita de BATE e à esquerda de BOLAS
const isSpeedLine = (x, y) => (y < 25 ? x > 100 && y > 10 : x < 50);

let ink = "#fff";

export function drawLogo() {
  const canvas = $("logo");
  const { x: left, w } = $("logo").closest("header").clientWidth >= NARROW ? FULL : SHORT;
  canvas.width = w;
  canvas.height = ROWS;
  canvas.style.aspectRatio = `${w} / ${ROWS}`;
  canvas.classList.toggle("short", w === SHORT.w);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = ink;
  for (const [x, y, tone] of logoTones()) {
    if (x < left || x >= left + w) continue;
    if (w === SHORT.w && isSpeedLine(x, y)) continue;
    ctx.globalAlpha = tone;
    ctx.fillRect(x - left, y - TOP, 1, 1);
  }
}

// Centro e raio da bola na logo, em frações da largura e da altura dela (r, da largura). Usado no painel de testes
export function logoBall() {
  const { x: left, w } = $("logo").width === SHORT.w ? SHORT : FULL;
  return { x: (BALL_SLOT.x + 0.5 - left) / w, y: (BALL_SLOT.y + 0.5 - TOP) / ROWS, r: BALL_SLOT.r / w };
}

// Acompanha as cores do modo: extremo e golden point
export function tintLogo(color) {
  if (color === ink) return;
  ink = color;
  drawLogo();
}
