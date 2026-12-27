import { clamp } from "../utils.js";

// Cena da tela inicial: um tenista saca, a bola vem até a câmera e vira o O de BATE BOLAS.
// Tudo é desenhado numa grade de pixels grandes. Coordenadas do "mundo": o nome ocupa x 10 a 145 e y 9 a 42.
const X0 = -80,
  Y0 = -80,
  LW = 340,
  LH = 340; // área do mundo guardada em memória
export const BALL_SLOT = { x: 73.5, y: 32.5, r: 7 }; // lugar da bola no nome
// Tempos, em segundos
export const T = { saque: 1.5, quique: 2.1, perto: 2.6, encaixe: 2.95, menu: 3.5 };

const phase = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const mix = (a, b, k) => a + (b - a) * k;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const threshold = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const dither = (x, y, v) => v > threshold(x, y);
const cacheLayer = (f) => {
  const m = new Float32Array(LW * LH);
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) m[y * LW + x] = f(x + X0, y + Y0);
  return (x, y) => {
    x -= X0;
    y -= Y0;
    return x < 0 || y < 0 || x >= LW || y >= LH ? 0 : m[y * LW + x];
  };
};

// ----- Nome -----
const LETRAS = {
  B: ["111110", "110011", "110011", "111110", "110011", "110011", "111110"],
  A: ["011110", "110011", "110011", "111111", "110011", "110011", "110011"],
  T: ["111111", "001100", "001100", "001100", "001100", "001100", "001100"],
  E: ["111111", "110000", "110000", "111100", "110000", "110000", "111111"],
  L: ["110000", "110000", "110000", "110000", "110000", "110000", "111111"],
  S: ["011111", "110000", "110000", "011110", "000011", "000011", "111110"],
};
function writeWord(set, palavra, x, y0) {
  for (const c of palavra) {
    if (c === "O") {
      x += 17;
      continue;
    } // o lugar da bola
    LETRAS[c].forEach((linha, j) =>
      [...linha].forEach((k, i) => {
        if (k === "1")
          for (let q = 0; q < 4; q++) {
            const yy = j * 2 + (q >> 1);
            set.add(x + i * 2 + (q & 1) + 4 - Math.floor(yy / 3) + "," + (y0 + yy));
          }
      }),
    );
    x += 14;
  }
}
const addStripe = (set, x, y, w) => {
  for (let i = 0; i < w; i++) {
    set.add(x + i + "," + y);
    set.add(x + i + "," + (y + 1));
  }
};
const bate = new Set(),
  bolas = new Set();
writeWord(bate, "BATE", 42, 9);
addStripe(bate, 104, 11, 40);
addStripe(bate, 103, 15, 26);
addStripe(bate, 101, 20, 14);
writeWord(bolas, "BOLAS", 50, 26);
addStripe(bolas, 10, 28, 38);
addStripe(bolas, 24, 33, 22);
addStripe(bolas, 34, 37, 11);
// 1 = letra, 0.5 = sombra, -1 = contorno preto, 0 = nada
function letterLayer(set) {
  const tem = (x, y) => set.has(x + "," + y);
  const sombra = (x, y) => !tem(x, y) && (tem(x - 1, y - 1) || tem(x - 2, y - 2));
  const cheio = (x, y) => tem(x, y) || sombra(x, y);
  return cacheLayer((x, y) => {
    if (y < 4 || y > 48) return 0;
    if (tem(x, y)) return 1;
    if (sombra(x, y)) return 0.5;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cheio(x + i, y + j)) return -1;
    return 0;
  });
}
const cBate = letterLayer(bate),
  cBolas = letterLayer(bolas);
// Região do nome inteiro, onde a raquete e os raios não aparecem
const isTaken = (x, y) =>
  cBate(x, y) > 0 || cBolas(x, y) > 0 || Math.hypot(x - BALL_SLOT.x, y - BALL_SLOT.y) < 7.5;
const cOcupado = cacheLayer((x, y) => (isTaken(x, y) ? 1 : 0));
const cZona = cacheLayer((x, y) => {
  if (y < 2 || y > 48) return 0;
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (cOcupado(x + i, y + j)) return 1;
  const ha = (dx, dy, n) => {
    for (let k = 1; k <= n; k++) if (cOcupado(x + dx * k, y + dy * k)) return true;
    return false;
  };
  return (ha(-1, 0, 14) && ha(1, 0, 14)) || (ha(0, -1, 6) && ha(0, 1, 6)) ? 1 : 0;
});

// ----- Raquete e raios (aparecem no encaixe) -----
const racketAxes = (x, y) => {
  const a = x - BALL_SLOT.x,
    b = y - BALL_SLOT.y;
  return [b * 0.5736 - a * 0.8192, a * 0.5736 + b * 0.8192];
};
const inHead = (x, y, k) => {
  const [u, v] = racketAxes(x, y);
  return Math.hypot(u / (34 - k), v / (28.5 - k)) <= 1;
};
function inFrame(x, y) {
  const [u, v] = racketAxes(x, y);
  if (inHead(x, y, 0)) return !inHead(x, y, 3);
  if (u > 28 && u <= 46 && Math.abs(Math.abs(v) - (46 - u) * 0.62) < 1.9) return true;
  if (u > 44 && u <= 50) return Math.abs(v) < 2.8;
  if (u > 50 && u <= 61) return Math.abs(v) < 4 && Math.floor(u) % 4 !== 1;
  return u > 61 && u <= 64 && Math.abs(v) < 5;
}
const cFinal = cacheLayer((x, y) => {
  if (cZona(x, y)) return 0;
  if (inFrame(x, y)) return 0.85;
  if (inHead(x, y, 3) && ((x - 73) % 5 === 0 || (y - 32) % 5 === 0)) return 0.42;
  if (inFrame(x - 1, y - 1) || inFrame(x - 2, y - 2)) return 0.4;
  const [u, v] = racketAxes(x, y);
  if (inHead(x, y, -4) || (u > 0 && u < 68 && Math.abs(v) < 9)) return 0;
  const a = x - BALL_SLOT.x,
    b = (y - BALL_SLOT.y) * 1.1,
    r = Math.hypot(a, b);
  const raio = Math.floor((Math.atan2(b, a) + Math.PI) / (Math.PI / 14)) % 2 === 0;
  return raio && dither(x, y, clamp((r - 30) / 66, 0, 0.85)) ? 0.26 : 0;
});

// ----- Quadra vista de trás, com torcida ao fundo -----
const HZ = 47;
const cQuadra = cacheLayer((x, y) => {
  const dx = Math.abs(x - 79.5);
  if (y < HZ) {
    if (y >= 32 && y < 45) {
      // torcida
      const fila = Math.floor((y - 32) / 4),
        j = (y - 32) % 4,
        xx = x + 400 + (fila % 2) * 2,
        i = xx % 4,
        n = Math.floor(xx / 4);
      if ((n * 37 + fila * 71 + n * n * 13) % 9 === 0) return 0;
      return j === 0 ? 0 : j === 1 ? (i === 1 || i === 2 ? 0.24 : 0) : i < 3 ? 0.17 : 0;
    }
    return y === 45 ? 0.4 : 0;
  }
  const t = (y - HZ) / 48,
    fora = 26 + t * 84,
    e = 0.6 + t * 1.2;
  if (Math.abs(dx - fora) < e || Math.abs(dx - fora * 0.76) < e) return 0.6;
  if (dx < fora && (y === HZ + 2 || y === HZ + 24 || y === HZ + 25)) return 0.6;
  if (y > HZ + 9 && y < HZ + 15 && dx < fora + 5) return y === HZ + 10 ? 0.8 : (x + y) & 1 ? 0.45 : 0;
  if (dx < e * 0.8 && y > HZ + 14 && y < HZ + 25) return 0.6;
  return dither(x, y, dx < fora ? 0.1 : 0.25) ? 0.2 : 0;
});

// ----- Bola de tênis girando em 3D -----
const COSTURA = Array.from({ length: 72 }, (_, i) => {
  const a = (i / 72) * Math.PI * 2;
  return [
    0.75 * Math.cos(a) + 0.25 * Math.cos(3 * a),
    0.75 * Math.sin(a) - 0.25 * Math.sin(3 * a),
    0.866 * Math.sin(2 * a),
  ];
});
export function drawBall(px, cx, cy, r, giro) {
  if (r < 1.6) {
    px(Math.round(cx), Math.round(cy), 1);
    if (r > 0.9) {
      px(Math.round(cx) + 1, Math.round(cy), 1);
      px(Math.round(cx), Math.round(cy) + 1, 1);
      px(Math.round(cx) + 1, Math.round(cy) + 1, 1);
    }
    return;
  }
  const c = Math.cos(giro),
    s = Math.sin(giro),
    ci = Math.cos(0.5),
    si = Math.sin(0.5);
  // gira em torno do eixo vertical, com o eixo um pouco inclinado
  const pts = COSTURA.map(([x, y, z]) => {
    const a = x * c + z * s,
      b = z * c - x * s;
    return [a * ci - y * si, a * si + y * ci, b];
  }).filter((p) => p[2] > -0.1);
  const g = Math.max(0.13, 0.62 / r),
    lim = 1 - (g * g) / 2;
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const a = (x - cx) / r,
        b = (y - cy) / r,
        d = a * a + b * b;
      if (d > 1) {
        if (Math.sqrt(d) * r < r + 1.3) px(x, y, 0);
        continue;
      }
      const z = Math.sqrt(1 - d);
      let costura = false;
      for (const p of pts)
        if (a * p[0] + b * p[1] + z * p[2] > lim) {
          costura = true;
          break;
        }
      px(x, y, costura ? 0.12 : a + b > 0.95 ? 0.72 : 1);
    }
}

// ----- Tenista: articulações por pose, em pixels a partir dos pés -----
const POSES = {
  pronto: {
    q: [0, -7],
    o: [0, -13],
    c: [0, -17],
    p1: [-3, 0],
    p2: [3, 0],
    e1: [-3, -10],
    m1: [-2, -8],
    e2: [4, -10],
    m2: [4, -8],
    r: [9, -11],
  },
  lanca: {
    q: [0, -7],
    o: [0, -13],
    c: [0, -17],
    p1: [-4, 0],
    p2: [3, 0],
    e1: [-3, -16],
    m1: [-4, -20],
    e2: [4, -10],
    m2: [7, -9],
    r: [11, -5],
  },
  armado: {
    q: [1, -6],
    o: [0, -12],
    c: [-1, -16],
    p1: [-4, 0],
    p2: [3, 0],
    e1: [-3, -15],
    m1: [-4, -19],
    e2: [5, -13],
    m2: [5, -17],
    r: [9, -21],
  },
  bate: {
    q: [0, -9],
    o: [0, -15],
    c: [-1, -19],
    p1: [-3, -1],
    p2: [2, -2],
    e1: [-3, -12],
    m1: [-1, -11],
    e2: [3, -19],
    m2: [3, -23],
    r: [4, -29],
  },
  depois: {
    q: [0, -7],
    o: [-1, -12],
    c: [-2, -16],
    p1: [-4, 0],
    p2: [4, -1],
    e1: [-4, -10],
    m1: [-2, -9],
    e2: [1, -10],
    m2: [-4, -7],
    r: [-9, -3],
  },
};
const QUADROS = [
  [0, "pronto"],
  [0.55, "pronto"],
  [0.85, "lanca"],
  [1.15, "armado"],
  [1.32, "armado"],
  [T.saque, "bate"],
  [T.saque + 0.18, "depois"],
  [9, "depois"],
];
const PE = { x: 86, y: 50 };
function drawLimb(px, a, b, v, grossa) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(PE.x + mix(a[0], b[0], i / n)),
      y = Math.round(PE.y + mix(a[1], b[1], i / n));
    px(x, y, v);
    if (grossa) {
      px(x + 1, y, v);
      if (grossa > 1) px(x - 1, y, v);
    }
  }
}
function drawPlayer(tp, px) {
  let i = 0;
  while (i < QUADROS.length - 2 && tp >= QUADROS[i + 1][0]) i++;
  const [ta, a] = QUADROS[i],
    [tb, b] = QUADROS[i + 1],
    k = phase(tp, ta, tb),
    P = {};
  for (const j in POSES[a])
    P[j] = [mix(POSES[a][j][0], POSES[b][j][0], k), mix(POSES[a][j][1], POSES[b][j][1], k)];
  // contorno preto e depois o corpo
  for (const borda of [1, 0]) {
    const p = borda
      ? (x, y) => {
          for (let j = -1; j <= 1; j++) for (let q = -1; q <= 1; q++) px(x + q, y + j, 0);
        }
      : px;
    drawLimb(p, P.q, P.p1, 0.8, 1);
    drawLimb(p, P.q, P.p2, 0.8, 1);
    drawLimb(p, P.q, P.o, 1, 2);
    drawLimb(p, P.o, P.e1, 0.9);
    drawLimb(p, P.e1, P.m1, 0.9);
    drawLimb(p, P.o, P.e2, 0.9);
    drawLimb(p, P.e2, P.m2, 0.9);
    drawLimb(p, P.m2, P.r, 0.7);
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++)
        if (Math.hypot(x, y) < 2.1)
          p(Math.round(PE.x + P.c[0]) + x, Math.round(PE.y + P.c[1]) + y, y === -1 ? 0.45 : 1);
    // cabeça da raquete, alinhada com o cabo
    const ang = Math.atan2(P.r[1] - P.m2[1], P.r[0] - P.m2[0]),
      cx = P.r[0] + Math.cos(ang),
      cy = P.r[1] + Math.sin(ang);
    for (let y = -5; y <= 5; y++)
      for (let x = -5; x <= 5; x++) {
        const u = x * Math.cos(ang) + y * Math.sin(ang),
          v = y * Math.cos(ang) - x * Math.sin(ang),
          d = Math.hypot(u / 4, v / 3);
        if (d < 1.12)
          p(Math.round(PE.x + cx) + x, Math.round(PE.y + cy) + y, d > 0.72 ? 1 : (x + y) & 1 ? 0.4 : 0);
      }
  }
  return P;
}

// ----- Caminho da bola -----
export function ballAt(t) {
  if (t < 0.55) {
    const k = Math.abs(Math.sin((t / 0.55) * Math.PI));
    return { x: PE.x - 4, y: PE.y - 1 - 8 * (1 - k), r: 1 };
  } // quica antes do saque
  if (t < 0.85) return { x: PE.x - 4, y: PE.y - mix(9, 21, phase(t, 0.55, 0.85)), r: 1 };
  if (t < T.saque) {
    const k = phase(t, 0.85, T.saque);
    return {
      x: PE.x + mix(-4, 4, k),
      y: PE.y - 21 - 9 * k - 14 * Math.sin(k * Math.PI) * (1 - k * 0.3),
      r: 1,
    };
  }
  if (t < T.quique) {
    const k = phase(t, T.saque, T.quique),
      p = k * k;
    return { x: mix(PE.x + 4, 70, k), y: mix(PE.y - 30, 78, mix(k, p, 0.7)), r: mix(1, 5, p) };
  }
  if (t < T.perto) {
    const k = phase(t, T.quique, T.perto),
      s = 1 - (1 - k) * (1 - k);
    return { x: mix(70, 78, k), y: mix(78, 40, s), r: mix(5, 27, k * k) };
  }
  const k = phase(t, T.perto, T.encaixe),
    p = k * k * k;
  return { x: mix(78, BALL_SLOT.x, p), y: mix(40, BALL_SLOT.y, p), r: mix(27, BALL_SLOT.r, p) };
}

// ----- Composição de um quadro -----
// Tamanho da grade para uma janela de w por h; ox e oy dizem que ponto do mundo fica no canto
export function titleView(w, h) {
  w = Math.max(1, w);
  h = Math.max(1, h);
  const portrait = w / h < 1.15;
  const cell = Math.max(1, portrait ? w / 98 : Math.min(w / 156, h / 95));
  const gw = Math.ceil(w / cell),
    gh = Math.ceil(h / cell);
  return {
    gw,
    gh,
    ox: Math.round((portrait ? 85 : 78) - gw / 2),
    oy: portrait ? -Math.round((gh - 95) * 0.4) : 0,
    buf: new Float32Array(gw * gh),
  };
}

// Centro e raio da bola do nome, em frações da largura e da altura da tela (r, da largura). Usado no painel de testes
export function titleBall(w, h) {
  const { gw, gh, ox, oy } = titleView(w, h);
  return { x: (BALL_SLOT.x + 0.5 - ox) / gw, y: (BALL_SLOT.y + 0.5 - oy) / gh, r: BALL_SLOT.r / gw };
}

// Desenha o instante t (em segundos) em view.buf: 0 é preto e 1 é branco. Depois de T.encaixe, a bola gira no lugar do O
// calm: sem o tremor da batida, para quem pede menos movimento no aparelho
export function renderTitle(t, view, calm = false) {
  const { gw: GW, gh: GH, ox: OX, oy: OY, buf } = view;
  const tq = Math.floor(t * 24) / 24; // movimento "quadro a quadro", mais retrô
  const depois = t - T.encaixe,
    bateu = depois >= 0;
  const treme =
    !calm && bateu && depois < 0.28 ? Math.round(Math.sin(depois * 90) * 3 * (1 - depois / 0.28)) : 0;
  const px = (x, y, v) => {
    x -= OX;
    y -= OY;
    if (x >= 0 && y >= 0 && x < GW && y < GH) buf[y * GW + x] = v;
  };
  const entra = phase(t, 0, 0.35),
    sai = phase(t, T.quique + 0.05, T.perto);
  const raioFinal = bateu ? depois * 260 : -1;
  const chega = 1 - Math.pow(1 - phase(t, T.quique + 0.2, T.perto + 0.15), 3),
    desl = Math.round((1 - chega) * 170);
  // fundo
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = i + OX + treme,
        y = j + OY;
      let v = 0;
      if (!bateu) {
        if (sai < 1) {
          v = cQuadra(x, y);
          const l = threshold(x, y);
          if (l > entra || l < sai) v = 0;
        }
      } else {
        const d = Math.hypot(x - BALL_SLOT.x, y - BALL_SLOT.y);
        if (d < raioFinal) v = d > raioFinal - 5 && !cZona(x, y) ? 1 : cFinal(x, y);
      }
      buf[j * GW + i] = v;
    }
  if (t < T.perto)
    drawPlayer(tq, (x, y, v) => {
      const l = threshold(x, y);
      if (l < entra && l > sai) px(x, y, v);
    });
  // nome: BATE entra pela direita, B LAS pela esquerda
  if (chega > 0)
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const x = i + OX + treme,
          y = j + OY;
        if (y < 4 || y > 48) continue;
        const a = cBate(x - desl, y),
          b = cBolas(x + desl, y),
          v = Math.max(a, b);
        if (v > 0) buf[j * GW + i] = v;
        else if (a < 0 || b < 0) buf[j * GW + i] = 0;
      }
  // bola: rastro, sombra, poeira do quique e a própria bola
  if (t > T.saque && !bateu)
    for (let k = 5; k > 0; k--) {
      const c = ballAt(Math.max(T.saque, t - k * 0.022));
      if (c.r < 14)
        for (let y = Math.floor(c.y - c.r); y <= c.y + c.r; y++)
          for (let x = Math.floor(c.x - c.r); x <= c.x + c.r; x++)
            if (Math.hypot(x - c.x, y - c.y) <= c.r * (1 - k * 0.1) && (x + y) & 1) px(x, y, 0.55 - k * 0.07);
    }
  const p = phase(t, T.quique, T.quique + 0.25);
  if (p > 0 && p < 1)
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      px(Math.round(70 + Math.cos(a) * 16 * p), Math.round(83 + Math.sin(a) * 9 * p), 0.9 - p * 0.6);
    }
  const f = phase(t, T.saque, T.saque + 0.12);
  if (f > 0 && f < 1)
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      for (let d = 3; d < 7; d++)
        px(
          Math.round(PE.x + 4 + Math.cos(a) * (d + f * 4)),
          Math.round(PE.y - 30 + Math.sin(a) * (d + f * 4)),
          1,
        );
    }
  const c = bateu ? BALL_SLOT : ballAt(t);
  // gira rápido no ar e desacelera até um giro calmo no nome
  const giro = bateu ? T.encaixe * 14 + depois * 1.8 + 2.4 * (1 - Math.exp(-depois * 3)) : t * 14;
  if (entra > 0.5) drawBall(px, c.x - (bateu ? treme : 0), c.y, c.r, giro);
}

// Pontos acesos do nome, com a bola parada: [x, y, tom]. Usado na logo pequena
export function logoTones() {
  const tones = new Map();
  for (let y = 4; y <= 48; y++)
    for (let x = 0; x < 160; x++) {
      const v = Math.max(cBate(x, y), cBolas(x, y));
      if (v > 0) tones.set(`${x},${y}`, [x, y, v]);
    }
  drawBall((x, y, v) => tones.set(`${x},${y}`, [x, y, v]), BALL_SLOT.x, BALL_SLOT.y, BALL_SLOT.r, 0.6);
  return [...tones.values()].filter((p) => p[2] > 0);
}
