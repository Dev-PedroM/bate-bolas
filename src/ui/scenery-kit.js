// Ferramentas para desenhar os cenários numa folha de tons, de 0 (nada) a 1 (branco)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const hash = (n) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

export function makeSheet(w, h) {
  const buf = new Float32Array(w * h);
  const s = {
    w,
    h,
    buf,
    ground: Math.round(h * (w / h < 1 ? 0.92 : 0.74)), // linha do chão: perto da base da quadra ou, em pé, no fim da tela
    narrow: w < 150, // celular em pé: os dois lados não cabem inteiros
    px(x, y, v) {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = v;
    },
    // só clareia, para luzes
    glow(x, y, v) {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < w && y < h && buf[y * w + x] < v) buf[y * w + x] = v;
    },
    dith: (x, y, k) => k > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16,
    rect(x, y, a, b, v) {
      for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) s.px(x + i, y + j, v);
    },
    line(x0, y0, x1, y1, v) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= n; i++) s.px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v);
    },
    disc(x, y, r, v) {
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) s.px(x + i, y + j, v);
    },
    ring(x, y, r, v) {
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const d = i * i + j * j;
          if (d <= r * r + r * 0.6 && d > (r - 1) * (r - 1) + (r - 1) * 0.6) s.px(x + i, y + j, v);
        }
    },
    // facho de luz, de (x, y) para baixo
    beam(x, y, angle, spread, length, v) {
      for (let j = 1; j < length; j++) {
        const c = x + Math.tan(angle) * j;
        const half = 1 + j * spread;
        for (let i = Math.ceil(c - half); i <= c + half; i++)
          if (s.dith(i & 1023, (y + j) | 0, 0.42 * (1 - j / length) + 0.06)) s.glow(i, y + j, v);
      }
    },
    // pessoa vista de frente; base é o pé. jump: pixels no ar; arms: braços para cima; hat: chapéu
    person(x, base, v, { jump = 0, arms = false, hat = false, size = 1 } = {}) {
      const y = base - jump;
      const b = 3 + size;
      s.rect(x, y - b + 1, 5, b, v);
      s.rect(x + 1, y - b - 2, 3, 3, v * 1.25);
      if (hat) s.rect(x, y - b - 2, 5, 1, v * 1.7);
      if (arms) {
        s.rect(x - 1, y - b - 2, 1, 4, v);
        s.rect(x + 5, y - b - 2, 1, 4, v);
      }
    },
  };
  return s;
}
// o mesmo desenho dos dois lados: chama fn(x, dir) com a distância até a borda
// single: na tela estreita, um só, no centro, com a largura dada
export const both = (s, fn, single) => {
  if (s.narrow && single) return fn((x) => x + Math.round((s.w - single) / 2), 1);
  fn((x) => x, 1);
  fn((x) => s.w - 1 - x, -1);
};
