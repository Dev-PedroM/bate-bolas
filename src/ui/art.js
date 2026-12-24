import { $ } from "../utils.js";

// Desenhos em pixels
export function drawRacket() {
  const c = $("art").getContext("2d"),
    px = (x, y, k) => {
      c.fillStyle = k ? "#fff" : "#000";
      c.fillRect(x, y, 1, 1);
    };
  for (let y = 0; y < 56; y++)
    for (let x = 0; x < 56; x++) {
      // eixo da raquete na diagonal: u desce pelo cabo, v é a largura
      const dx = x - 35,
        dy = y - 20,
        u = (dy - dx) / 1.4142,
        v = (dx + dy) / 1.4142,
        e = Math.hypot(u / 20, v / 16.5),
        e2 = Math.hypot(u / 17.4, v / 13.9);
      let k = 0;
      if (e <= 1 && e2 > 1) k = 1;
      else if (e2 <= 1) k = dx % 5 === 0 || dy % 5 === 0;
      else if (u > 15 && u <= 26 && Math.abs(Math.abs(v) - (26 - u) * 0.6) < 1.5) k = 1;
      else if (u > 25 && u <= 43 && Math.abs(v) < (u > 29 ? 3 : 2)) k = u <= 29 || Math.floor(u) % 4 !== 0;
      if (k) px(x, y, 1);
    }
  // bolinha sobre a raquete, com contorno preto e a costura da bola de tênis
  for (let y = 0; y < 56; y++)
    for (let x = 0; x < 56; x++) {
      const dx = x - 35,
        dy = y - 20,
        d = Math.hypot(dx, dy);
      if (d < 9.6) px(x, y, 0);
      if (d < 7.6)
        px(
          x,
          y,
          !(Math.abs(Math.hypot(dx + 9, dy) - 5.5) < 0.55 || Math.abs(Math.hypot(dx - 9, dy) - 5.5) < 0.55),
        );
    }
}

export const TROPHY = [
  "..##########",
  "..##########",
  "...#########",
  "############",
  "##..########",
  "#...##.#####",
  "#...##.#####",
  "#...##.####.",
  "##..##.####.",
  ".##.##.#####",
  "..####.#####",
  "...#########",
  "....########",
  ".....#######",
  "......######",
  "........####",
  ".........###",
  "..........##",
  "..........##",
  ".........###",
  ".......#####",
  ".....#######",
  ".....#......",
  ".....#......",
  ".....#######",
  "...#########",
];

export function drawTrophy() {
  const c = $("cup").getContext("2d");
  c.fillStyle = "#fff";
  TROPHY.forEach((r, y) =>
    [...r].forEach((k, x) => {
      if (k === "#") {
        c.fillRect(x, y, 1, 1);
        c.fillRect(23 - x, y, 1, 1);
      }
    }),
  );
}
