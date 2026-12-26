// Cenários da campanha, em pixels grandes, atrás da quadra. Cada um tem uma parte parada (still), feita uma vez por
// tamanho de tela, e uma viva (live), refeita a cada quadro. Os tons vão de 0 (nada) a 1 (branco) e ficam baixos de
// propósito: a bola precisa ser sempre a coisa mais clara da tela.
// O meio fica escondido pela quadra, então o que importa mora nos lados, no alto e no chão.
import { both, hash } from "./scenery-kit.js";
import { FREE } from "./scenery-free.js";
import { banda } from "./scenery-band.js";
import { museu } from "./scenery-museum.js";
import { guerra } from "./scenery-war.js";

// ----- RALÉZITO: quadra de rua, com o morro atrás -----
const HOUSES = [];
const ralezito = {
  still(s) {
    const { w, ground: g } = s;
    HOUSES.length = 0;
    for (let i = 0; i < w / 5; i++) s.px(hash(i) * w, hash(i + 50) * g * 0.5, 0.2);
    // casas empilhadas: as de trás primeiro, mais altas nas pontas
    const hill = (x) => {
      const edge = Math.min(x, w - x) / (w / 2);
      return g - 14 - (1 - edge) ** 1.3 * Math.min(g * 0.6, 62);
    };
    for (let row = 0; row < 7; row++)
      for (let x = -6, i = 0; x < w; i++) {
        const id = row * 40 + i;
        const a = 10 + Math.floor(hash(id) * 8);
        const b = 9 + Math.floor(hash(id + 9) * 5);
        const top = Math.round(hill(x + a / 2) + row * 9 + hash(id + 3) * 4);
        if (top < g - 6) {
          const v = 0.07 + row * 0.012 + hash(id + 5) * 0.05;
          s.rect(x, top, a, g - top, v);
          s.rect(x, top, a, 1, v + 0.1);
          s.rect(x + a - 1, top, 1, b, 0.03);
          for (let k = 2; k < a - 3; k += 5) {
            const lit = hash(id * 7 + k) > 0.45;
            s.rect(x + k, top + 3, 3, 3, lit ? 0.32 : 0.02);
            if (lit) HOUSES.push([x + k, top + 3, id + k]);
          }
          if (hash(id + 21) > 0.7) {
            s.rect(x + 2, top - 4, 5, 3, 0.16); // caixa-d'água
            s.rect(x + 3, top - 1, 3, 1, 0.1);
          } else if (hash(id + 22) > 0.6) {
            s.rect(x + a - 4, top - 6, 1, 6, 0.2); // antena
            s.rect(x + a - 6, top - 6, 5, 1, 0.2);
            s.rect(x + a - 5, top - 4, 3, 1, 0.2);
          }
        }
        x += a;
      }
    // fios entre os postes
    both(s, (X) => {
      s.rect(X(20) - 1, 10, 2, g - 10, 0.2);
      s.rect(X(20) - 6, 13, 12, 1, 0.2);
    });
    for (const k of [0, 5])
      for (let x = 0; x < w; x++) {
        const u = ((x - 20) / (w - 40)) * 2 - 1;
        s.px(x, 13 + k + (1 - u * u) * 7, 0.18);
      }
    // alambrado
    for (let y = g - 17; y < g; y++)
      for (let x = 0; x < w; x++) if ((x + y) % 6 === 0 || (x - y + 6000) % 6 === 0) s.px(x, y, 0.15);
    s.rect(0, g - 18, w, 1, 0.3);
    for (let x = 4; x < w; x += 26) s.rect(x, g - 20, 1, 20, 0.3);
    // chão rachado, com as linhas da quadra
    s.rect(0, g, w, 1, 0.34);
    for (let y = g + 2; y < s.h; y++) for (let x = 0; x < w; x++) if (s.dith(x, y, 0.08)) s.px(x, y, 0.1);
    for (let i = 0; i < 9; i++) {
      let x = hash(i + 70) * w;
      let y = g + 3 + hash(i + 80) * (s.h - g - 8);
      for (let k = 0; k < 9; k++) s.px((x += 1 + hash(i * 9 + k)), (y += hash(i * 5 + k) * 2 - 1), 0.2);
    }
  },
  live(s, t, m) {
    const { ground: g, w } = s;
    // janelas que apagam e acendem
    for (const [x, y, id] of HOUSES)
      if (hash(id + Math.floor(t / 2.5 + hash(id) * 9)) > 0.86) s.rect(x, y, 3, 3, 0.05);
    // pipas, puxadas pelo vento
    for (const [k, x0, y0] of [
      [0, 0.13, 0.16],
      [1, 0.88, 0.24],
    ]) {
      const x = x0 * w + Math.sin(t * 0.9 + k * 2) * 7;
      const y = y0 * s.h + Math.cos(t * 1.3 + k) * 4;
      for (let j = -4; j <= 4; j++) s.rect(x - (4 - Math.abs(j)), y + j, 2 * (4 - Math.abs(j)) + 1, 1, 0.42);
      s.line(x, y - 4, x, y + 4, 0.12);
      s.line(x - 4, y, x + 4, y, 0.12);
      for (let i = 1; i < 14; i++) s.px(x + Math.sin(t * 4 - i * 0.7) * 2, y + 4 + i, i % 4 ? 0.2 : 0.4);
    }
    // gente nas lajes e na beira da quadra
    both(s, (X, d) => {
      for (let i = 0; i < 9; i++) {
        const j = m.jump(i * 1.7, 2.4);
        s.person(X(2 + i * 8) - (d < 0 ? 4 : 0), g - 1, 0.19 + hash(i) * 0.07, {
          jump: j,
          arms: hash(i + 3) > 0.5 && m.up,
          size: 2,
        });
      }
      // paredão: os alto-falantes batem com a música
      const bx = X(38) - (d < 0 ? 15 : 0);
      s.rect(bx, g - 34, 16, 34, 0.05);
      s.rect(bx, g - 34, 16, 1, 0.34);
      s.rect(bx, g - 34, 1, 34, 0.2);
      s.rect(bx + 15, g - 34, 1, 34, 0.2);
      for (const [cy, r] of [
        [g - 27, 4],
        [g - 11, 6],
      ]) {
        s.ring(bx + 8, cy, r, 0.3);
        s.disc(bx + 8, cy, Math.round(r * (0.3 + 0.4 * m.beat)), 0.2 + 0.24 * m.beat);
      }
      s.rect(bx + 3, g - 20, 10, 1, 0.2);
    });
  },
};

// ----- JOSÉLIO: coliseu em ruínas -----
const joselio = {
  still(s) {
    const { w, ground: g } = s;
    for (let i = 0; i < w / 5; i++) s.px(hash(i + 600) * w, hash(i + 650) * g * 0.6, 0.24);
    // lua enorme, meio escondida pela quadra
    const r = Math.round(Math.min(w * 0.36, 58));
    const my = Math.round(Math.min(g * 0.52, s.h * 0.42));
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y) / r;
        if (d > 1) continue;
        const crater = [
          [-0.5, -0.45, 0.2],
          [0.1, -0.7, 0.13],
          [0.55, -0.35, 0.24],
          [-0.75, 0.1, 0.12],
          [0.8, 0.2, 0.1],
        ].some(([a, b, c]) => Math.hypot(x / r - a, y / r - b) < c);
        const v = crater ? 0.13 : 0.2;
        s.px(
          w / 2 + x,
          my + y,
          d > 0.96 ? 0.34 : s.dith((x + 64) & 63, (y + 64) & 63, 1.1 - d * 0.7) ? v : v * 0.6,
        );
      }
    s.rect(0, g, w, 1, 0.4);
    for (let y = g + 1; y < s.h; y++) for (let x = 0; x < w; x++) if (s.dith(x, y, 0.09)) s.px(x, y, 0.12);
    // lajes quebradas
    for (let i = 0; i < 14; i++) {
      const x = hash(i + 90) * w;
      const y = g + 4 + hash(i + 95) * (s.h - g - 8);
      s.line(x, y, x + 6 + hash(i) * 12, y + hash(i + 2) * 3, 0.24);
    }
  },
  live(s, t, m) {
    const { w, ground: g } = s;
    // raio: um clarão curto e raro, só no céu
    const c = t / 5.3;
    const n = Math.floor(c);
    const age = (c - n) * 5.3;
    if (!m.calm && age < 0.28) {
      let x = (hash(n) < 0.5 ? hash(n + 1) * 0.24 : 1 - hash(n + 1) * 0.24) * w;
      for (let y = 0; y < g - 20; y++) {
        x += (hash(n * 50 + (y >> 2)) - 0.5) * 3.4;
        s.rect(x, y, age < 0.12 ? 2 : 1, 1, age < 0.12 ? 0.8 : 0.36);
        if (y % 17 === 9) s.line(x, y, x + (hash(n + y) - 0.5) * 22, y + 9, 0.34);
      }
    }
    // três andares de arcos; a cada ponto do jogador, mais um pedaço cai
    both(s, (X, d) => {
      const at = (x, y, a, b, v) => s.rect(d > 0 ? x : w - x - a, y, a, b, v);
      for (let a = 0; a < 3; a++)
        for (let i = 0; i < (s.narrow ? 4 : 6) - a; i++) {
          const id = a * 10 + i + (d < 0 ? 100 : 0);
          const x = i * 14;
          const y = g - 22 * (a + 1);
          const life = hash(id + 4) + (2 - a) * 0.42; // os de cima caem primeiro
          const lost = m.damage * 1.25 - life;
          if (lost > 0) {
            if (a === 0) at(x, g - 5 - Math.floor(hash(id) * 4), 13, 8, 0.12);
            continue;
          }
          const ragged = a === 2 || lost > -0.2;
          at(x, y + (ragged ? 4 : 0), 14, 22 - (ragged ? 4 : 0), 0.12);
          if (ragged)
            for (let k = 0; k < 14; k += 2) at(x + k, y + 4 - Math.floor(hash(id * 7 + k) * 5), 2, 5, 0.12);
          else at(x, y, 14, 2, 0.28);
          at(x + 3, y + 9, 8, 13, 0.02);
          at(x + 4, y + 7, 6, 2, 0.02);
          at(x + 5, y + 6, 4, 1, 0.02);
          at(x + 2, y + 9, 1, 13, 0.24);
          // vultos nos arcos: só os olhos, que piscam
          if (hash(id + 8) > 0.35 && Math.sin(t * 0.9 + id * 2.3) > -0.85) {
            const look = Math.round(Math.sin(t * 0.7 + id) * 1);
            at(x + 5 + look, y + 14, 1, m.up ? 2 : 1, 0.62);
            at(x + 8 + look, y + 14, 1, m.up ? 2 : 1, 0.62);
          }
        }
      // tochas
      for (const x of s.narrow ? [] : [77, 92]) {
        at(x, g - 13, 2, 13, 0.24);
        at(x - 1, g - 14, 4, 1, 0.34);
        for (let k = 0; k < 9; k++) {
          const u = (t * 2.1 + k / 9 + hash(k + x)) % 1;
          const f = Math.sin(t * 9 + k * 2 + x) * 1.6 * u;
          at(x + 0.5 + f, g - 15 - u * 9, u < 0.5 ? 2 : 1, 2, 0.75 * (1 - u * 0.7));
        }
      }
      // pedras caindo depois de um ponto
      if (m.hype > 0)
        for (let k = 0; k < 9; k++) {
          const u = 1 - m.hype;
          const y = g - 60 + k * 4 + u * u * 95;
          if (y < g) at(hash(k + m.score[0] * 9) * 70, y, 2 + (k % 3), 2 + (k % 2), 0.32);
        }
    });
    // brasas subindo
    for (let i = 0; i < 46; i++) {
      const u = (t * (0.05 + hash(i) * 0.07) + hash(i + 30)) % 1;
      const x = hash(i + 60) * w + Math.sin(t * 1.4 + i) * 3;
      s.glow(x, g + 14 - u * (g + 10), 0.75 * (1 - u) + 0.08);
    }
  },
};

export const SCENES = { ralezito, balaruffas: museu, praieiro: banda, negao: guerra, joselio, ...FREE };
