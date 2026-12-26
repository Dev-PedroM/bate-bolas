// KAISER: uma batalha. O exército da esquerda é o do jogador e o da direita, o do Kaiser. As bombas caem nos
// tempos da música, e quem está ganhando atira mais, avança e manda mais bombas para o outro lado.
import { both, hash } from "./scenery-kit.js";

const FALL = 2.6; // tempos da música que uma bomba leva para cair

// Força de cada lado, de 0.12 a 1
const power = (m, side) => Math.max(0.12, Math.min(1, 0.5 + (m.score[side] - m.score[1 - side]) * 0.12));

function explosion(s, x, y, k, size) {
  if (k < 0 || k >= 1) return;
  const r = Math.round(size * Math.sqrt(k));
  if (k < 0.16) s.disc(x, y - 2, Math.max(2, Math.round(size * 0.7)), 0.7);
  else {
    for (let j = -r; j <= 1; j++)
      for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, j * 1.2) / r;
        if (d < 1 && s.dith((x + i + 400) & 1023, (y + j + 400) | 0, (1 - k) * (0.4 + d * 0.7)))
          s.glow(x + i, y + j, 0.55 * (1 - k * 0.6));
      }
  }
  // terra voando
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * (0.12 + 0.76 * hash(i + size));
    const v = size * (1.3 + hash(i * 3) * 1.4);
    const px = x + Math.cos(a) * v * k * 1.6;
    const py = y + Math.sin(a) * v * k * 1.9 + k * k * size * 2.6;
    if (py < y + 1) s.rect(px, py, 1 + (i % 2), 1, 0.45 * (1 - k * 0.5));
  }
}

function tank(s, X, d, base, t, m, side) {
  const p = power(m, side);
  const push = Math.round((p - 0.5) * 12); // quem ganha avança
  const x0 = 4 + push;
  const at = (x, y, a, b, v) => s.rect(d > 0 ? X(x0 + x) : X(x0 + x) - a + 1, base + y, a, b, v);
  // um tiro a cada tantos tempos
  const every = Math.max(2, Math.round(7 - p * 5));
  const shot = (((m.beats + side * 1.5) % every) + every) % every;
  const recoil = m.still || shot > 0.5 ? 0 : Math.round(3 * (1 - shot * 2));
  const tread = Math.floor(t * (m.still ? 0 : p * 9)) % 4;
  at(2, -7, 30, 7, 0.09);
  at(0, -5, 34, 4, 0.09);
  at(1, -8, 32, 1, 0.3);
  at(1, 0, 32, 1, 0.24);
  for (let i = 0; i < 34; i += 4) {
    at((i + tread) % 34, -8, 2, 1, 0.45);
    at(33 - ((i + tread) % 34), 0, 2, 1, 0.36);
  }
  for (let i = 0; i < 5; i++) at(3 + i * 6, -6, 4, 5, 0.26);
  at(3, -13, 29, 5, 0.22);
  at(5, -14, 25, 1, 0.36);
  at(9 - recoil, -20, 15, 6, 0.25);
  at(10 - recoil, -21, 12, 1, 0.4);
  at(12 - recoil, -23, 5, 2, 0.3);
  at(24 - recoil, -19, 17, 2, 0.36);
  at(40 - recoil, -20, 3, 4, 0.42);
  if (!m.still && shot < 0.35) {
    const r = shot < 0.12 ? 4 : 2;
    at(43, -18 - r, r * 2, r * 2 + 1, 0.7);
    at(43 + r * 2, -18, 3, 1, 0.6);
  }
  // o projétil cruza o céu por cima da quadra e explode do outro lado
  if (!m.still && shot < 3) {
    const u = shot / 1.6;
    const from = X(x0 + 44);
    const target =
      d > 0
        ? s.w - 26 - hash(Math.floor((m.beats + side * 1.5) / every)) * 24
        : 26 + hash(Math.floor((m.beats + side * 1.5) / every) + 5) * 24;
    if (u < 1) {
      const x = from + (target - from) * u;
      const y = base - 18 - Math.sin(u * Math.PI) * Math.min(62, base - 24);
      for (let k = 0; k < 5; k++) s.glow(x - k * d * 1.6, y + k * 0.6 * (u < 0.5 ? 1 : -1), 0.65 - k * 0.12);
    } else explosion(s, Math.round(target), s.ground - 1, u - 1, 7);
  }
  if (m.score[side] + 2 < m.score[1 - side])
    for (let i = 0; i < 16; i++) {
      // tanque do lado que perde solta fumaça
      const u = (t * 0.35 + i / 16) % 1;
      s.disc(
        X(x0 + 14 + Math.sin(i * 2 + t) * 3 * u - u * 8),
        Math.round(base - 21 - u * 34),
        1 + Math.round(u * 3),
        0.2 * (1 - u),
      );
    }
}

function soldier(s, x, base, d, id, t, m, side) {
  const p = power(m, side);
  const v = 0.27 + hash(id) * 0.05;
  const won = m.winner === side;
  const lost = m.winner === 1 - side;
  if (won) {
    // comemora com o fuzil para o alto
    const j = Math.round(Math.abs(Math.sin(t * 8 + id)) * 3);
    s.rect(x - 2, base - 11 - j, 5, 7, v);
    s.rect(x - 2, base - 4 - j, 2, 4, v);
    s.rect(x + 1, base - 4 - j, 2, 4, v);
    s.rect(x - 1, base - 14 - j, 3, 3, 0.42);
    s.rect(x - 2, base - 16 - j, 5, 2, 0.36);
    s.line(x + 3, base - 10 - j, x + 4, base - 20 - j, 0.45);
    return;
  }
  // quem está perdendo se encolhe atrás dos sacos de areia
  const duck = lost ? 3 : Math.round((1 - p) * 3 * (Math.sin(t * 1.3 + id * 2) > 0 ? 1 : 0.4));
  const y = base - 8 + duck;
  s.rect(x - 2, y, 5, 8, v);
  s.rect(x - 1, y - 3, 3, 3, 0.4);
  s.rect(x - 2, y - 5, 5, 2, 0.34); // capacete
  s.rect(x - 3, y - 3, 7, 1, 0.34);
  if (lost) {
    if (id % 2) {
      // bandeira branca
      s.line(x + 3, y, x + 3, y - 16, 0.36);
      for (let i = 0; i < 8; i++)
        s.rect(x + 4 + i, y - 16 + Math.round(Math.sin(t * 6 - i * 0.8)), 1, 5, 0.6);
    }
    return;
  }
  const rate = 0.5 + p * 2.6; // tiros por segundo
  const c = m.still ? 0.9 : (t * rate + hash(id) * 7) % 1;
  const fires = !m.still && hash(Math.floor(t * rate + hash(id) * 7) + id * 13) < 0.25 + p * 0.75;
  const kick = fires && c < 0.15 ? 1 : 0;
  s.line(x - kick * d, y + 1, x + d * (9 - kick), y - 1, 0.5);
  s.rect(x + d * 2, y, 2, 2, 0.36);
  if (fires && c < 0.16) {
    s.rect(x + d * 10 - 1, y - 2, 3, 3, 0.75);
    s.px(x + d * 13, y - 1, 0.6);
  }
  if (fires && c < 0.5) for (let k = 0; k < 4; k++) s.glow(x + d * (14 + c * 90 + k), y - 1 - c * 4, 0.5);
}

function plane(s, x, y, d, t) {
  s.rect(x - 7, y, 15, 3, 0.3);
  s.rect(x - d * 8 - 1, y - 3, 2, 4, 0.34);
  s.rect(x - 3, y - 3, 9, 1, 0.42);
  s.rect(x - 3, y + 4, 9, 1, 0.42);
  s.line(x - 1, y - 3, x - 1, y + 4, 0.24);
  s.line(x + 4, y - 3, x + 4, y + 4, 0.24);
  const spin = Math.floor(t * 20) % 2;
  s.rect(x + d * 8, y - 2 + spin, 1, 7 - spin * 2, 0.5);
}

export const guerra = {
  still(s) {
    const { w, ground: g } = s;
    // horizonte em ruínas, com fumaça
    for (let y = 0; y < g; y++)
      for (let x = 0; x < w; x++) if (s.dith(x, y, 0.05 + 0.2 * (y / g) ** 2)) s.px(x, y, 0.09);
    for (let x = -4, i = 0; x < w; i++) {
      const a = 9 + Math.floor(hash(i + 20) * 10);
      const b = 16 + Math.floor(hash(i + 40) * 26);
      for (let k = 0; k < a - 2; k++) {
        const top = b - Math.floor(hash(i * 9 + (k >> 1)) * 11);
        s.rect(x + k, g - 14 - top, 1, top, 0.085);
        s.px(x + k, g - 14 - top, 0.17);
      }
      for (let y = 6; y < b - 10; y += 6)
        for (let k = 2; k < a - 4; k += 4) s.rect(x + k, g - 14 - y, 2, 3, 0.025);
      x += a + Math.floor(hash(i) * 5);
    }
    // morro de cada lado, onde ficam os tanques
    for (let x = 0; x < w; x++) {
      const e = Math.min(x, w - x);
      const y = 13 + Math.round(4 * Math.cos(Math.min(e, 70) / 24));
      s.rect(x, g - y, 1, y, 0.06);
      s.px(x, g - y, 0.2);
    }
    // terra de ninguém: crateras, arame e estacas
    s.rect(0, g, w, s.h - g, 0.03);
    s.rect(0, g, w, 1, 0.34);
    for (let y = g + 1; y < s.h; y++) for (let x = 0; x < w; x++) if (s.dith(x, y, 0.13)) s.px(x, y, 0.11);
    for (let i = 0; i < 9; i++) {
      const x = hash(i + 5) * w;
      const y = g + 6 + hash(i + 15) * (s.h - g - 10);
      const r = 4 + hash(i) * 6;
      for (let k = -r; k <= r; k++) {
        const q = Math.sqrt(1 - (k / r) ** 2) * r * 0.3;
        s.rect(x + k, y - q, 1, q * 2, 0.015);
        s.px(x + k, y - q, 0.24);
      }
    }
    for (let x = 0; x < w; x++) {
      const y = g + 13 + Math.sin(x * 0.9) * 2;
      s.px(x, y, 0.24);
      s.px(x, y + 3 - Math.sin(x * 0.9) * 3, 0.2);
      if (x % 14 === 4) {
        s.line(x - 3, g + 19, x + 3, g + 9, 0.3);
        s.line(x + 3, g + 19, x - 3, g + 9, 0.3);
      }
    }
  },
  live(s, t, m) {
    const { w, ground: g } = s;
    // holofotes procurando aviões
    both(s, (X, d) => {
      const a = Math.sin(t * 0.5 + d) * 0.5 + d * 0.15;
      for (let j = 0; j < g - 24; j++) {
        const c = X(48) + Math.tan(a) * j;
        const half = 1 + j * 0.07;
        for (let i = Math.ceil(c - half); i <= c + half; i++)
          if (s.dith(i & 1023, (g - 16 - j) | 0, 0.2 * (1 - j / g))) s.glow(i, g - 16 - j, 0.16);
      }
    });
    // aviões de quem está ganhando (no empate, um de cada)
    const lead = Math.sign(m.score[0] - m.score[1]);
    for (let i = 0; i < 3; i++) {
      const side = lead === 0 ? i % 2 : lead > 0 ? 0 : 1;
      const d = side ? -1 : 1;
      const u = (t * 0.075 + i * 0.37) % 1.15;
      plane(
        s,
        Math.round(d > 0 ? u * w * 1.1 - 12 : w + 12 - u * w * 1.1),
        10 + i * 8 + Math.round(Math.sin(t * 1.4 + i) * 2),
        d,
        t,
      );
    }
    both(s, (X, d) => {
      const side = d > 0 ? 0 : 1;
      tank(s, X, d, g - 15, t, m, side);
      const n = s.narrow ? 3 : 4;
      const step = s.narrow ? 17 : 18;
      for (let i = 0; i < n; i++) soldier(s, X(5 + i * step), g - 5, d, i + side * 20, t, m, side);
      // sacos de areia
      const end = n * step - 2;
      for (let row = 0; row < 2; row++)
        for (let x = row * 3; x < end - row * 3; x += 6) {
          const x1 = d > 0 ? X(x) : X(x) - 5;
          s.rect(x1, g - 3 - row * 3, 5, 3, 0.2);
          s.rect(x1, g - 3 - row * 3, 5, 1, 0.32);
        }
    });
    // bombas: uma chega ao chão a cada tempo da música; com vantagem grande, duas
    if (m.winner !== undefined) return;
    const now = Math.floor(m.beats);
    const gap = Math.abs(m.score[0] - m.score[1]);
    for (let b = now - 1; b <= now + Math.ceil(FALL); b++)
      for (let k = 0; k < (gap >= 3 || m.up ? 2 : 1); k++) {
        const id = b * 3.7 + k * 37.3;
        const onRight = hash(id) < power(m, 0); // cai do lado de quem está perdendo
        const reach = s.narrow ? 0.46 : 0.27;
        const x = Math.round((onRight ? 1 - reach * hash(id + 7) : reach * hash(id + 7)) * w);
        const left = b - m.beats; // tempos até o chão
        if (left > 0) {
          if (left > FALL) continue;
          const u = 1 - left / FALL;
          const y = Math.round(22 + (g - 24) * u * u);
          s.rect(x - 1, y - 5, 3, 5, 0.6);
          s.px(x, y, 0.6);
          s.rect(x - 2, y - 7, 5, 1, 0.5);
          for (let i = 0; i < 4; i++) s.glow(x, y - 10 - i * 3, 0.24);
        } else explosion(s, x, g - 1 + (b % 3) * 4, -left / 0.95, m.calm ? 6 : 10);
      }
  },
};
