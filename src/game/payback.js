// Última fase do JOSÉLIO: as passivas dos oponentes que ele venceu antes voltam contra ele. A partir de PAYBACK.from
// pontos, cada ponto traz uma, na ordem da campanha, e a bola espera o golpe. Ele não tem como desviar, e o que
// aconteceu com a barra se acumula até o fim da fase. O raio dele mesmo é o golpe final, em acts.js.
// S.payback guarda o golpe da vez, { k, t, hitAt, hit, over, ... }, e o estado da barra: hurts (tudo o que já sofreu),
// hurt (o último), hurtAt, blood, burst e tremor.
import { S } from "../state.js";
import { beep, blast, clang, hum, snap } from "../audio.js";
import { BOMBS, H, KITE, OPPONENTS, PADDLE_X, PAYBACK, SWORDS, W, WAVE } from "../config.js";
import { isFalling } from "../game/acts.js";
import { bombAt, LINE_X, shiver } from "../game/passives.js";
import { barHeight, playerName } from "../game/rules.js";
import { announce } from "../ui/hud.js";
import { clamp } from "../utils.js";

const HURT = {
  pipa: ["rachada", "a barra rachou"],
  espadas: ["lenta", "a barra ficou mais lenta"],
  onda: ["trêmula", "a barra está tremendo"],
  bombas: ["menor", "a barra perdeu um terço"],
};

// O que cada uma precisa além do relógio. As posições são espelhadas: 0 é a borda da direita. "t" é por onde o
// relógio começa, e "hitAt", quando ela acerta
const SETUP = {
  // a linha vem da barra do jogador, um pouco frouxa
  pipa() {
    const from = W - LINE_X;
    const line = Array.from({ length: 13 }, (_, i) => {
      const u = i / 12;
      const y = S.leftY + (S.rightY - S.leftY) * u + Math.sin(u * Math.PI) * 26;
      return [from + (LINE_X - from) * u, Math.min(H - 4, y)];
    });
    return { stage: "linha", line: [...line, [PADDLE_X, S.rightY]], hitAt: KITE.fuse };
  },
  // sem vão: as espadas fecham a borda inteira
  espadas: () => ({ t: SWORDS.warn - PAYBACK.swords, y: -H, gap: 0, hitAt: SWORDS.warn + 0.06 }),
  onda() {
    const size = H * WAVE.height;
    return { y: clamp(S.rightY, size / 2, H - size / 2), size, hitAt: WAVE.warn + 0.12 };
  },
  // a fila começa pela ponta mais perto dele, para a bola não esperar demais
  bombas() {
    const n = Math.floor(H / S.cfg.pc) + 1;
    const size = H / n;
    const spots = Array.from({ length: n }, (_, i) => (i + 0.5) * size);
    if (S.rightY > H / 2) spots.reverse();
    const reach = S.cfg.pc / 2 + size / 2 - BOMBS.slack;
    return { spots, size, hitAt: bombAt(spots.findIndex((y) => Math.abs(S.rightY - y) <= reach)) };
  },
};

const LENGTH = {
  pipa: () => KITE.fuse,
  espadas: () => SWORDS.warn + SWORDS.out,
  onda: () => WAVE.warn + WAVE.on,
  bombas: (p) => bombAt(p.spots.length - 1) + 0.5,
};

// Qual passiva vem com o placar atual
export function paybackKind() {
  if (!isFalling()) return null;
  const i = S.score[0] - PAYBACK.from;
  return OPPONENTS.slice(0, -1)[i]?.passive ?? null;
}

// Chamada depois de cada ponto do jogador, com o saque já marcado
export function startPayback() {
  const k = paybackKind();
  const old = S.payback;
  if (!k) {
    if (old) old.over = true; // sem golpe novo, os ferimentos continuam
    return;
  }
  const { hurts = [], hurt = null, blood = [], tremor = 0 } = old ?? {};
  S.payback = { k, t: 0, hit: false, over: false, hurts, hurt, hurtAt: -1e9, blood, burst: null, tremor };
  Object.assign(S.payback, SETUP[k]());
  S.delay = S.payback.hitAt - S.payback.t + PAYBACK.rest;
  beep(180, 0.12);
}

function strikeHim(p) {
  p.hit = true;
  p.hurtAt = performance.now();
  const name = playerName(1);
  if (p.k === "pipa") {
    snap(1);
    p.burst = { line: p.line, at: p.hurtAt };
  }
  if (p.k === "espadas") beep(120, 0.2);
  const [hurt, text] = HURT[p.k];
  p.hurt = hurt;
  p.hurts.push(hurt);
  announce(`${OPPONENTS.find((o) => o.passive === p.k).n} contra ${name}: ${text}`);
}

// Quanto da velocidade dele sobra: nada enquanto o golpe não chega, e parte dela depois das espadas
export function paybackSpeed() {
  const p = S.payback;
  if (!p) return 1;
  if (!p.hit) return 0;
  return p.hurts.includes("lenta") ? PAYBACK.slow : 1;
}

export function tickPayback(dt) {
  const p = S.payback;
  if (!p) return;
  const before = p.t;
  p.t += dt;
  const at = (moment) => before < moment && p.t >= moment;
  if (p.k === "espadas" && at(SWORDS.warn)) clang();
  if (p.k === "onda" && at(WAVE.warn)) hum(WAVE.on);
  if (p.k === "bombas") p.spots.forEach((_, i) => at(bombAt(i)) && blast());
  if (!p.hit && p.t >= p.hitAt) strikeHim(p);
  if (p.t >= LENGTH[p.k](p)) p.over = true; // o golpe acabou, mas a barra continua ferida
  // tremor em volta do lugar e pingos por onde ele passa, como na barra do jogador
  const h = barHeight(1) / 2;
  const base = S.rightY - p.tremor;
  S.rightY = clamp(base + (p.hurts.includes("trêmula") ? shiver(S.actTime) : 0), h, H - h);
  p.tremor = S.rightY - base;
  if (!p.hurts.includes("lenta")) return;
  const last = p.blood.at(-1);
  if (!last || Math.abs(S.rightY - last.y) > 7) p.blood.push({ y: S.rightY, at: performance.now() });
  if (p.blood.length > 90) p.blood.shift();
}
