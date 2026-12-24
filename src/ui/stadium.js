// Fundo das telas de jogo: torcida e holofotes, atrás da quadra. A opacidade fica em #stadium, no game.css.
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
  drawStadium();
}

drawStadium();
addEventListener("resize", drawStadium);
