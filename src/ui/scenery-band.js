// CLASH: um show de rock. Cada músico segue o próprio instrumento na partitura (m.heard), então a banda toca
// de verdade a música que está saindo.
import { both, hash } from "./scenery-kit.js";

const hit = (h, length) => Math.max(0, 1 - h.age / length); // 1 na hora da nota, 0 depois de length segundos

// Guitarrista ou baixista. cx: centro; base: pés; dir: para onde aponta o braço da guitarra; o: jeito de cada um
function player(s, cx, base, dir, strum, note, bob, o) {
  const v = 0.26;
  const lean = Math.round(strum * 2) * dir;
  const down = Math.round(bob * 2);
  const hip = base - 15 + down;
  const neck = hip - 13;
  const leg = (x, k) => {
    s.line(cx + k, hip, x, base, v);
    s.line(cx + k + 1, hip, x + 1, base, v);
    s.rect(x - (dir < 0 ? 2 : 0), base, 4, 1, 0.36);
  };
  leg(cx - 6, -2);
  leg(cx + 5, 1);
  s.rect(cx - 4, neck + 1, 9, 13, v); // tronco
  s.rect(cx - 5, neck + 1, 11, 3, v);
  if (o.vest) s.rect(cx - 1, neck + 1, 3, 12, 0.42);
  // cabeça batendo junto com a nota
  const hx = cx + lean + (strum > 0.4 ? dir : 0);
  const hy = neck - 4 + Math.round(strum * 3);
  s.disc(hx, hy, 3, 0.4);
  if (o.hair === "long") {
    s.rect(hx - 4, hy - 4, 9, 3, 0.18);
    for (const k of [-4, 4]) s.line(hx + k, hy - 2, hx + k - dir * strum * 5, hy + 7 - strum * 5, 0.2);
    s.rect(hx - 4 * dir - (dir > 0 ? 1 : 0), hy - 2, 2, 8 - Math.round(strum * 4), 0.18);
  } else if (o.hair === "spikes")
    for (let k = -3; k <= 3; k += 2) s.line(hx + k, hy - 3, hx + k * 1.6, hy - 7, 0.42);
  else {
    s.rect(hx - 5, hy - 3, 11, 1, 0.42); // chapéu
    s.rect(hx - 3, hy - 6, 7, 3, 0.3);
  }
  // instrumento: corpo no quadril, braço subindo
  const gx = cx - dir * 2;
  const gy = hip - 2;
  const L = o.bass ? 21 : 17;
  const ex = gx + dir * L;
  const ey = gy - 8 - Math.round(strum * 3);
  s.line(gx, gy, ex, ey, 0.5);
  s.line(gx, gy + 1, ex, ey + 1, 0.3);
  s.rect(ex - (dir < 0 ? 2 : 0), ey - 1, 3, 3, 0.55);
  s.disc(gx - dir, gy + 1, 4, 0.62);
  s.disc(gx - dir * 3, gy + 3, 3, 0.62);
  s.rect(gx - dir * 2, gy, 2, 3, 0.1);
  // mão no braço (anda conforme a nota) e mão que bate nas cordas
  const k = 0.45 + 0.45 * (1 - (((note ?? 60) % 12) + 1) / 13);
  const fx = gx + (ex - gx) * k;
  const fy = gy + (ey - gy) * k;
  s.line(cx + dir * 4, neck + 3, fx, fy, 0.36);
  s.rect(fx - 1, fy - 1, 2, 3, 0.5);
  const sy = gy - 2 + Math.round(strum * 6);
  s.line(cx - dir * 5, neck + 3, cx - dir * 8, neck + 8, 0.36);
  s.line(cx - dir * 8, neck + 8, gx - dir, sy, 0.36);
  s.rect(gx - dir - 1, sy, 2, 2, 0.55);
}

function drummer(s, cx, base, m) {
  const kick = hit(m.heard("kick"), 0.22);
  const snare = hit(m.heard("snare"), 0.25);
  const hat = hit(m.heard("hat"), 0.14);
  const crash = hit(m.heard("crash"), 1.2);
  const g = base - 6;
  s.rect(cx - 24, g, 49, 6, 0.1); // praticável
  s.rect(cx - 24, g, 49, 1, 0.36);
  // baterista
  const nod = Math.round(Math.max(snare, kick * 0.6) * 2);
  s.rect(cx - 4, g - 27 + nod, 9, 13, 0.26);
  s.disc(cx, g - 31 + nod * 2, 3, 0.42);
  s.rect(cx - 4, g - 34 + nod * 2, 9, 2, 0.6); // faixa na testa
  s.rect(cx - 6, g - 33 + nod * 2, 2, 1 + nod * 2, 0.5);
  // pratos
  const cymbal = (x, y, ring) => {
    s.line(x, y, x, g, 0.2);
    const a = Math.sin(ring * 22) * ring * 2.5;
    s.line(x - 6, y - a, x + 6, y + a, 0.4 + 0.3 * ring);
  };
  cymbal(cx - 19, g - 24, crash);
  cymbal(cx + 19, g - 24, crash);
  cymbal(cx - 21, g - 14, hat * 0.5);
  // caixas
  for (const x of [cx - 8, cx + 8]) {
    s.rect(x - 4, g - 19, 9, 6, 0.16);
    s.rect(x - 4, g - 19, 9, 1, 0.45);
  }
  s.rect(cx - 17, g - 11, 9, 5, 0.18);
  s.rect(cx - 17, g - 11, 9, 1, 0.45 + 0.3 * snare);
  s.rect(cx + 9, g - 11, 9, 9, 0.16);
  s.rect(cx + 9, g - 11, 9, 1, 0.42);
  // bumbo, que incha na batida
  const r = 8 + Math.round(kick);
  s.disc(cx, g - 8, r, 0.06);
  s.ring(cx, g - 8, r, 0.5);
  s.ring(cx, g - 8, 4 + Math.round(kick * 2), 0.2 + 0.35 * kick);
  // baquetas: a esquerda na caixa e a direita no chimbal ou no prato
  const stick = (x0, x1, y1, k) => {
    const up = (1 - k) * 9;
    s.line(cx + x0, g - 24 + nod, cx + x0 * 2.4, g - 20 - up * 0.4, 0.4);
    s.line(cx + x0 * 2.4, g - 20 - up * 0.4, cx + x1, g + y1 - up, 0.6);
  };
  stick(-4, -13, -12, snare);
  if (crash > 0.7) stick(4, 19, -25, crash);
  else stick(4, 13, -12, hat);
}

export const banda = {
  still(s) {
    const { w, ground: g } = s;
    // treliça no alto e cortina no fundo
    for (let x = 0; x < w; x++) {
      const fold = Math.sin(x * 0.55) + Math.sin(x * 0.21);
      for (let y = 12; y < g; y++) if (s.dith(x, y, 0.16 + fold * 0.08)) s.px(x, y, 0.075);
      s.px(x, 6 + Math.abs((x % 10) - 5), 0.2);
    }
    s.rect(0, 5, w, 1, 0.3);
    s.rect(0, 11, w, 1, 0.3);
    if (!s.narrow)
      both(s, (X, d) => {
        s.rect(X(73) - (d < 0 ? 1 : 0), 5, 2, g - 5, 0.2);
        for (let y = 12; y < g; y += 6) s.line(X(70), y, X(76), y + 5, 0.14);
      });
    s.rect(0, g, w, 2, 0.32);
    for (let y = g + 2; y < s.h; y++) for (let x = 0; x < w; x++) if (s.dith(x, y, 0.07)) s.px(x, y, 0.1);
  },
  live(s, t, m) {
    const { w, ground: g, h } = s;
    const count = s.narrow ? 5 : 8;
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count) * w;
      s.rect(x - 2, 12, 5, 4, 0.3);
      s.beam(x, 15, Math.sin(t * 0.8 + i * 1.3) * 0.5, 0.12, g - 16, 0.12 + 0.1 * m.beat * (i % 2 ? 1 : 0.5));
      s.rect(x - 1, 16, 3, 1, 0.75);
    }
    const solo = m.heard("solo", "lead"); // "lead" e "stab" são do tema, quando o show é o mapa do DUELO
    const chord = m.heard("power", "stab");
    const bass = m.heard("bass");
    const base = g - 2;
    const jump = m.up ? m.jump(3, 6) : 0;
    // o retorno, na frente de cada um
    const wedge = (x) => {
      s.rect(x - 5, base - 2, 11, 4, 0.12);
      s.rect(x - 4, base - 3, 9, 1, 0.3);
    };
    const X = s.narrow ? [15, 40, 62, 86] : [16, 44, w - 58, w - 27];
    drummer(s, X[3], base, m);
    player(s, X[0], base - jump, 1, hit(solo, 0.28), solo.n, m.beat, { hair: "long", vest: true });
    player(s, X[1], base - jump, s.narrow ? 1 : -1, hit(chord, 0.24), chord.n, m.beat, { hair: "spikes" });
    player(s, X[2], base - jump, s.narrow ? 1 : 1, hit(bass, 0.3) * 0.7, bass.n, m.beat, {
      hair: "hat",
      bass: true,
    });
    for (const x of X.slice(0, 3)) wedge(x);
    // fontes de faíscas a cada ponto
    if (m.up)
      for (const x of s.narrow ? [3, w - 4] : [3, 66, w - 67, w - 4])
        for (let i = 0; i < 26; i++) {
          const u = (t * 1.7 + hash(i + x)) % 1;
          const a = (hash(i * 3 + x) - 0.5) * 16;
          s.px(x + a * u, g - 1 - 58 * u * (1.25 - u) * (0.6 + hash(i) * 0.5), 0.75 * (1 - u * 0.6));
        }
    // plateia de costas, com as mãos para o alto
    for (let row = 0; row < 3; row++)
      for (let i = -1; i < w / 9; i++) {
        const id = i + row * 60;
        const x = i * 9 + (row % 2) * 4;
        const y =
          g +
          14 +
          row * 8 -
          m.jump(id * 0.9, 3) -
          (m.still ? 0 : Math.round(m.beat * (hash(id + 4) > 0.4 ? 1 : 0)));
        if (y > h + 6) continue;
        const v = 0.13 + row * 0.03;
        s.rect(x, y, 8, h - y, 0.045);
        s.disc(x + 4, y - 2, 2, v);
        s.rect(x, y + 1, 8, 4, v);
        if (hash(id) > (m.up ? 0.25 : 0.55)) {
          const sway = m.still ? 0 : Math.round(Math.sin(t * 5 + id));
          const a = hash(id + 9) > 0.5 ? 0 : 7;
          s.rect(x + a, y - 6, 1, 8, v);
          s.rect(x + a + sway, y - 9, 2, 3, v * 1.3);
        }
      }
  },
};
