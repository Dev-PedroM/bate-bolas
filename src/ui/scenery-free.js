// Cenários fora da campanha: a arena do DUELO e do ONLINE e a quadra vazia do TREINO.
import { both, hash } from "./scenery-kit.js";

// ----- DUELO e ONLINE: arena lotada, com o placar nos telões -----
// números do telão, 3 por 5: cada algarismo é uma linha, em binário
const NUM = ["75557", "26227", "71747", "71717", "55711", "74717", "74757", "71122", "75757", "75717"];
function number(s, text, x, y, size, v) {
  for (const c of text) {
    const rows = c === "x" ? "05250" : NUM[c];
    [...rows].forEach((r, j) => {
      for (let i = 0; i < 3; i++) if (Number(r) & (4 >> i)) s.rect(x + i * size, y + j * size, size, size, v);
    });
    x += 4 * size;
  }
}
const arena = {
  still(s) {
    const { w, ground: g } = s;
    // cobertura com fileira de refletores, em curva
    for (let x = 0; x < w; x++) {
      const u = ((x - w / 2) / (w / 2)) ** 2;
      const y = 4 + (1 - u) * 5;
      s.rect(x, 0, 1, y, 0.07);
      s.px(x, y, 0.3);
      if (x % 9 < 6) s.rect(x, y + 1, 1, 2, 0.6);
    }
    for (const k of [0.4, 0.68]) s.rect(0, Math.round(16 + (g - 16) * k), w, 2, 0.24);
    // placas em volta da quadra
    s.rect(0, g - 7, w, 7, 0.09);
    s.rect(0, g - 7, w, 1, 0.34);
    s.rect(0, g, w, 1, 0.4);
    for (let y = g + 2; y < s.h; y++) for (let x = 0; x < w; x++) if (s.dith(x, y, 0.1)) s.px(x, y, 0.1);
    both(s, (X) => s.line(X(Math.min(60, w * 0.3)), g, X(Math.min(30, w * 0.15)), s.h, 0.3));
  },
  live(s, t, m) {
    const { w, ground: g } = s;
    // três andares de gente
    const cut = [16, Math.round(16 + (g - 16) * 0.4), Math.round(16 + (g - 16) * 0.68), g - 7];
    for (let a = 0; a < 3; a++) {
      const step = 5 + a;
      for (let y = cut[a] + 7 + a, r = 0; y < cut[a + 1]; y += 5 + a, r++)
        for (let i = -1; i < w / step; i++) {
          const id = i * 3.1 + r * 57 + a * 311;
          if (hash(id) < 0.05) continue;
          const x = i * step + (r % 2) * 3;
          const v = 0.09 + a * 0.025 + hash(id + 1) * 0.07;
          // ola: quando sai ponto, uma onda corre pela arquibancada
          const ola = m.hype > 0 && Math.abs(((x / w + 1.6 - m.hype * 1.6) % 1) - 0.5) < 0.09;
          const j = ola ? 2 : m.jump(id, 1.4);
          s.rect(x, y - 2 - j, step - 1, 3, v * 0.8);
          s.rect(x + 1, y - 4 - j, step - 3, 2, v * 1.3);
          if (ola || (hash(id + 2) > 0.8 && m.up)) s.rect(x, y - 6 - j, 1, 3, v * 1.4);
        }
    }
    // flashes de câmera
    for (let i = 0; i < 16; i++) {
      const c = t * 1.3 + hash(i) * 5;
      const n = Math.floor(c);
      if (c - n < 0.11 && hash(i * 9 + n) < 0.3 + m.hype * 0.6) {
        const x = hash(i * 3 + n * 7) * w;
        const y = 20 + hash(i * 5 + n * 11) * (g - 34);
        s.rect(x - 2, y, 5, 1, 0.8);
        s.rect(x, y - 2, 1, 5, 0.8);
      }
    }
    // telões com o placar de verdade
    both(s, (X, d) => {
      if (s.narrow) return; // o placar já está logo ali
      const k = w > 235 ? 3 : 2; // tamanho do pixel dos números: menor quando sobra pouco lado
      const a = 15 * k - 1;
      const b = 7 * k + 1;
      const x = d > 0 ? 5 * k - 2 : w - a - 5 * k + 2;
      s.rect(x + 8, 9, 1, 8, 0.24);
      s.rect(x + a - 9, 9, 1, 8, 0.24);
      s.rect(x - 2, 15, a + 4, b + 4, 0.34);
      s.rect(x, 17, a, b, 0.03);
      for (let y = 18; y < 17 + b; y += 3) s.rect(x, y, a, 1, 0.06);
      const text = `${m.score[0]}x${m.score[1]}`;
      const blink = m.hype > 0.35 && Math.floor(t * 8) % 2;
      if (!blink) number(s, text, Math.round(x + (a - (text.length * 4 - 1) * k) / 2), 17 + k, k, 0.5);
    });
    // letreiro correndo nas placas
    for (let i = 0; i < w; i++) {
      const k = Math.floor(i + t * 14) % 40;
      if (k < 18 && (k + 3) % 6 < 4) s.rect(i, g - 5, 1, 1, 0.34);
      if (k < 12 && (k + 3) % 6 < 4) s.rect(i, g - 3, 1, 1, 0.24);
    }
  },
};

// ----- TREINO: uma quadra de tênis à noite, só com dois postes acesos e o mato rasteiro em volta -----
const TUFTS = []; // tufos de capim: { x, y, h, v, id }
const treino = {
  still(s) {
    const { w, h, ground: g } = s;
    TUFTS.length = 0;
    // céu sem lua, só estrelas
    for (let i = 0; i < w * 0.9; i++)
      s.px(hash(i + 7) * w, hash(i + 307) ** 1.4 * (g - 22), 0.1 + hash(i + 57) * 0.24);
    // moitas baixas no horizonte
    for (let x = 0; x < w; x++) {
      const far = 9 + 3 * Math.sin(x * 0.07) + 2 * Math.sin(x * 0.19 + 2) + hash(x) * 1.6;
      s.rect(x, g - far, 1, far, 0.045);
      s.px(x, g - far, 0.12);
    }
    for (let x = -4, i = 0; x < w; i++) {
      const r = 4 + Math.round(hash(i + 11) * 4);
      for (let j = -r; j <= 0; j++)
        for (let k = -r - 2; k <= r + 2; k++)
          if ((k / (r + 2)) ** 2 + (j / r) ** 2 < 1)
            s.px(x + k, g + j, hash(k * 7 + j * 13 + i) > 0.72 ? 0.17 : 0.085);
      x += 9 + Math.round(hash(i + 21) * 12);
    }
    // piso da quadra em perspectiva, com as linhas
    s.rect(0, g, w, h - g, 0.03);
    const mid = w / 2;
    const depth = h - g;
    const edge = (y) => (s.narrow ? 0.3 : 0.31) * w + ((y - g) / depth) * w * (s.narrow ? 0.14 : 0.13);
    for (let y = g + 2; y < h; y++)
      for (let x = 0; x < w; x++) {
        const out = Math.abs(x - mid) - edge(y);
        if (out < 0 && s.dith(x, y, 0.3)) s.px(x, y, 0.1);
        else if (out >= 0 && s.dith(x, y, 0.1)) s.px(x, y, 0.08);
      }
    for (let y = g + 2; y < h; y++)
      for (const d of [-1, 1]) {
        s.rect(mid + d * edge(y), y, 2, 1, 0.42);
        s.px(mid + d * edge(y) * 0.8, y, 0.3);
      }
    s.rect(mid - edge(g + 2), g + 2, edge(g + 2) * 2, 1, 0.42);
    const service = g + Math.round(depth * 0.45);
    s.rect(mid - edge(service) * 0.8, service, edge(service) * 1.6, 1, 0.3);
    s.rect(mid, g + 2, 1, service - g, 0.3);
    // capim em volta: no fundo, atrás da quadra, e nos cantos da frente
    for (let i = 0; i < w * 0.75; i++)
      TUFTS.push({
        x: hash(i + 401) * w,
        y: g + 1,
        h: 3 + hash(i + 411) * 5,
        v: 0.15 + hash(i) * 0.12,
        id: i,
      });
    for (let i = 0; i < w * 1.1; i++) {
      const y = g + 4 + hash(i + 431) * (h - g - 4);
      const room = mid - edge(y) - 4;
      const u = hash(i + 421) * room;
      TUFTS.push({
        x: i % 2 ? u : w - u,
        y,
        h: 3 + ((y - g) / depth) * 5 + hash(i + 441) * 3,
        v: 0.16 + ((y - g) / depth) * 0.12,
        id: i + 900,
      });
    }
    TUFTS.sort((a, b) => a.y - b.y);
  },
  live(s, t, m) {
    const { w, ground: g } = s;
    for (let i = 0; i < 14; i++) {
      // algumas estrelas piscam
      const x = hash(i + 507) * w;
      const y = 4 + hash(i + 517) * (g - 40);
      if (Math.sin(t * (1 + hash(i)) + i * 2) > 0.3) s.px(x, y, 0.5);
    }
    // os dois postes, um de cada lado
    const post = s.narrow ? 13 : Math.min(40, w * 0.17);
    const foot = g + 7;
    const top = s.narrow ? Math.round(g * 0.62) : 21;
    const lamps = [];
    both(s, (X, d) => {
      const x = Math.round(X(post));
      const side = d > 0 ? 0 : 1;
      // quem marca faz a sua lâmpada brilhar mais; no match point, elas falham
      const flick = m.still ? (hash(Math.floor(t * 11) + side) > 0.35 ? 1 : 0.3) : 1;
      const power = flick * (m.up && m.scorer === side ? 1.35 : 1);
      const lx = x + d * 9;
      lamps.push([lx, top + 4]);
      // luz caindo em cone e a poça no chão
      const length = foot - top - 5;
      for (let j = 0; j < length; j++) {
        const half = 3 + j * 0.3;
        for (let i = -Math.ceil(half); i <= half; i++) {
          const k = (1 - Math.abs(i) / half) * 0.5 + 0.12;
          if (s.dith((lx + i + 512) & 1023, top + 5 + j, k * power * (1 - (j / length) * 0.45)))
            s.glow(lx + i, top + 5 + j, 0.19 * power);
        }
      }
      const pool = 3 + length * 0.36;
      for (let j = -5; j <= 9; j++)
        for (let i = -Math.ceil(pool); i <= pool; i++) {
          const q = (i / pool) ** 2 + (j / 8) ** 2;
          if (q < 1 && s.dith((lx + i + 512) & 1023, foot + j, (1 - q) * power))
            s.glow(lx + i, foot + j, 0.27 * power);
        }
      s.rect(x - 1, top, 3, foot - top, 0.24);
      s.rect(x - 1, top, 1, foot - top, 0.42);
      s.rect(x - 3, foot - 2, 7, 3, 0.3);
      s.line(x, top + 1, lx, top - 1, 0.36);
      s.rect(lx - 5, top - 1, 11, 3, 0.36);
      s.rect(lx - 4, top + 2, 9, 2, Math.min(0.5, 0.5 * power));
    });
    // capim balançando, mais claro perto das luzes
    const wind = Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.9) * 0.4 + (m.up ? 0.8 : 0);
    for (const { x, y, h, v, id } of TUFTS) {
      const near = Math.max(...lamps.map(([lx]) => Math.max(0, 1 - Math.abs(x - lx) / 30)));
      const tone = v + near * 0.16;
      const bend = (wind + Math.sin(t * 2.2 + x * 0.12)) * 0.9;
      for (let j = 0; j < h; j++)
        s.px(
          x + (bend * (j / h) ** 2 * h) / 5 + (id % 3 ? 0 : j * 0.35),
          y - j,
          tone * (0.65 + (0.5 * j) / h),
        );
      if (id % 23 === 0) s.rect(x + bend * 0.8, y - h - 1, 2, 2, tone + 0.18); // florzinhas
    }
    // mariposas em volta das lâmpadas
    for (const [lx, ly] of lamps)
      for (let i = 0; i < 5; i++) {
        const a = t * (2.1 + i * 0.5) + i * 1.9;
        s.px(lx + Math.cos(a) * (4 + i * 1.6), ly + 3 + Math.sin(a * 1.4) * (3 + i), 0.55);
      }
    // vaga-lumes no mato; a cada ponto, sobe uma revoada do lado de quem marcou
    for (let i = 0; i < 16; i++) {
      const x = hash(i + 601) * w + Math.sin(t * 0.6 + i * 2) * 7;
      const y = g - 3 - hash(i + 611) * 17 + Math.sin(t * 0.9 + i) * 3;
      const k = Math.sin(t * 1.7 + i * 2.6);
      if (k > 0.2) s.px(x, y, 0.2 + 0.4 * k);
    }
    const party = m.winner ?? (m.up ? m.scorer : -1);
    if (party >= 0)
      for (let i = 0; i < 30; i++) {
        const u = m.winner === undefined ? 1 - m.hype : (t * 0.3 + hash(i)) % 1;
        const x = hash(i + 621) * (s.narrow ? 0.46 : 0.28);
        s.glow(
          (party ? 1 - x : x) * w + Math.sin(t * 3 + i) * 3,
          g - u * (22 + hash(i + 631) * 42),
          0.7 * (1 - u),
        );
      }
    // bolas de treino esquecidas na quadra
    for (const [u, k] of [
      [0.07, 0.35],
      [0.2, 0.62],
      [0.93, 0.5],
      [0.81, 0.26],
    ]) {
      const x = u * w;
      const y = g + (s.h - g) * k;
      s.rect(x, y, 2, 2, 0.6);
      s.rect(x, y + 2, 3, 1, 0.02);
    }
  },
};

export const FREE = { treino, arena };
