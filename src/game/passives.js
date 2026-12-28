// Passivas dos quatro primeiros oponentes da campanha (o raio do JOSÉLIO fica em acts.js). Começam quando o jogador
// chega a PASSIVE.from pontos e voltam a cada PASSIVE.every segundos, sempre logo depois de uma rebatida dele: é
// quando a bola está longe e dá para reagir. Quem é atingido fica com a barra prejudicada até o próximo ponto.
// S.special é a passiva em andamento: { k, t, ... }; S.hurt, o que aconteceu com a barra do jogador.
import { S } from "../state.js";
import { beep, blast, clang, hum, snap } from "../audio.js";
import { BALL_R, BOMBS, H, KITE, OPPONENTS, PADDLE_W, PADDLE_X, PASSIVE, SWORDS, WAVE } from "../config.js";
import { barHeight, solidHeight } from "../game/rules.js";
import { announce } from "../ui/hud.js";
import { clamp } from "../utils.js";

export const LINE_X = PADDLE_X + PADDLE_W + BALL_R; // onde a bola encosta na barra do jogador
const kind = () => (S.mode === "camp" && OPPONENTS[S.stage]?.passive) || null;

export function resetPassive() {
  S.special = S.hurt = null;
  S.blood = [];
  S.tremor = 0;
  S.passiveTime = PASSIVE.every - 1; // a primeira vem logo depois de o jogador chegar a PASSIVE.from pontos
}

// Ponto de qualquer lado: a passiva para e a barra do jogador volta ao normal
export function endPassive() {
  // se o golpe nem chegou a acontecer, a vez não se perde: ela volta na próxima rebatida
  const s = S.special;
  const began =
    s &&
    (s.k === "pipa" ? s.stage !== "espera" : s.t >= { espadas: SWORDS, onda: WAVE, bombas: BOMBS }[s.k].warn);
  if (s && !began) S.passiveTime = PASSIVE.every;
  S.special = S.hurt = null;
  S.blood = [];
}

function wounded(what, text) {
  S.hurt = what;
  S.hurtAt = performance.now();
  announce(text);
}

// Espadas: o vão tem duas barras de altura e nunca aparece onde o jogador já está
function openSwords() {
  const gap = S.cfg.me * SWORDS.gap;
  let y;
  do y = gap / 2 + Math.random() * (H - gap);
  while (Math.abs(y - S.leftY) < gap * 0.5);
  return { y, gap, hit: false };
}

// Onda: uma faixa deitada bem onde o jogador está, para ele ter de sair
function openWave() {
  const size = H * WAVE.height;
  return { y: clamp(S.leftY, size / 2, H - size / 2), size, hit: false };
}

// Bombas: uma por espaço de barra, em fila, começando pela ponta mais longe do jogador
function lineBombs() {
  const n = Math.floor(H / S.cfg.me) + 1;
  const spots = Array.from({ length: n }, (_, i) => ((i + 0.5) * H) / n);
  return { spots: S.leftY < H / 2 ? spots.reverse() : spots, size: H / n, hit: false };
}
export const bombAt = (i) => BOMBS.warn + i * BOMBS.gap; // instante em que a bomba i estoura

// Chamada a cada rebatida, depois de a bola já ter mudado de direção
export function passiveHit(i) {
  const k = kind();
  const s = S.special;
  if (!s) {
    if (!k || i || S.score[0] < PASSIVE.from || S.passiveTime < PASSIVE.every) return;
    S.passiveTime = 0;
    S.special = { k, t: 0 };
    if (k === "pipa") Object.assign(S.special, { stage: "espera", line: [] });
    if (k === "espadas") Object.assign(S.special, openSwords());
    if (k === "bombas") Object.assign(S.special, lineBombs());
    if (k === "onda") Object.assign(S.special, openWave());
    if (k !== "pipa") beep(180, 0.12);
    return;
  }
  if (s.k === "pipa") {
    if (i && s.stage === "espera") {
      Object.assign(s, { stage: "voa", line: [[S.ball.x, S.ball.y]] });
      snap(0.5);
    } else if (!i && s.stage === "voa") {
      // rebatida: a bola volta a ser bola, e a linha fica esticada até estourar
      s.line.push([LINE_X, S.ball.y], [PADDLE_X, S.ball.y]);
      Object.assign(s, { stage: "linha", t: 0 });
    }
    return;
  }
  // Justiça: enquanto houver perigo, a bola volta para onde dá para rebater sem ser atingido
  if (i) aimAt(safeSpot(s));
}

// espaço livre acima (-1) ou abaixo (1) da faixa da onda
const room = (s, side) => (side < 0 ? s.y - s.size / 2 : H - s.y - s.size / 2);

function safeSpot(s) {
  // perto da beira do vão: dá para alcançar com a ponta da barra, mas quem só segue a bola se corta
  if (s.k === "espadas") return s.y + (Math.random() < 0.5 ? -1 : 1) * s.gap * (0.24 + Math.random() * 0.12);
  if (s.k === "onda") {
    // logo ao lado da faixa, do lado em que a barra cabe; dos dois, o mais perto do jogador
    const sides = [-1, 1].filter((side) => room(s, side) > S.cfg.me + 12);
    const near = sides.sort(
      (a, b) => Math.abs(s.y + a * s.size - S.leftY) - Math.abs(s.y + b * s.size - S.leftY),
    )[0];
    return s.y + near * (s.size / 2 + 16 + Math.random() * 40);
  }
  const arrives = s.t + (S.ball.x - LINE_X) / Math.hypot(S.ball.vx, S.ball.vy);
  // já estourou, ou vai demorar a estourar depois de a bola chegar; dos seguros, o mais perto do jogador
  const safe = s.spots.filter((_, i) => bombAt(i) + 0.35 < arrives || bombAt(i) > arrives + 0.45);
  const far = (y) => Math.abs(y - S.leftY);
  return safe.sort((a, b) => far(a) - far(b))[0] ?? S.leftY;
}
// Mesma velocidade, em linha reta até a altura y na barra do jogador
function aimAt(y) {
  const speed = Math.hypot(S.ball.vx, S.ball.vy);
  const dx = S.ball.x - LINE_X;
  const dy = clamp(y, BALL_R, H - BALL_R) - S.ball.y;
  const d = Math.hypot(dx, dy);
  S.ball.vx = (-speed * dx) / d;
  S.ball.vy = (speed * dy) / d;
  S.ball.c = 0;
}

const TICKS = {
  pipa(s) {
    if (s.stage === "voa") {
      const [x, y] = s.line.at(-1);
      if (Math.hypot(S.ball.x - x, S.ball.y - y) > 6) s.line.push([S.ball.x, S.ball.y]);
    }
    if (s.stage !== "linha" || s.t < KITE.fuse) return;
    snap(1);
    S.burst = { line: s.line, at: performance.now() };
    if (Math.abs(S.leftY - s.line.at(-1)[1]) <= barHeight(0) / 2 + 2)
      wounded("rachada", "A linha estourou na sua barra: ela rachou até o próximo ponto");
    S.special = null;
  },
  espadas(s, before) {
    if (before < SWORDS.warn && s.t >= SWORDS.warn) clang();
    if (s.t < SWORDS.warn) return;
    const out = Math.abs(S.leftY - s.y) + barHeight(0) / 2 - s.gap / 2;
    // logo no começo, uma folga: a lâmina ainda está saindo
    if (!s.hit && s.t > SWORDS.warn + 0.06 && out > 5) {
      s.hit = true;
      wounded("lenta", "Atingido pelas espadas: sua barra fica mais lenta até o próximo ponto");
      beep(120, 0.2);
    }
    if (s.t >= SWORDS.warn + SWORDS.out) S.special = null;
  },
  onda(s, before) {
    if (before < WAVE.warn && s.t >= WAVE.warn) hum(WAVE.on);
    if (s.t < WAVE.warn) return;
    const inside = barHeight(0) / 2 + s.size / 2 - Math.abs(S.leftY - s.y);
    if (!s.hit && s.t > WAVE.warn + 0.06 && s.t < WAVE.warn + WAVE.on - 0.1 && inside > 5) {
      s.hit = true;
      wounded("trêmula", "Atingido pela onda sonora: sua barra treme até o próximo ponto");
    }
    if (s.t >= WAVE.warn + WAVE.on) S.special = null;
  },
  bombas(s, before) {
    s.spots.forEach((y, i) => {
      const at = bombAt(i);
      if (before >= at || s.t < at) return;
      blast();
      if (s.hit || Math.abs(S.leftY - y) > barHeight(0) / 2 + s.size / 2 - BOMBS.slack) return;
      s.hit = true;
      wounded("menor", "Atingido pela bomba: sua barra perdeu um terço até o próximo ponto");
    });
    if (s.t > bombAt(s.spots.length - 1) + 0.5) S.special = null;
  },
};

// Força da onda, de 0 a 1: entra e sai aos poucos, para a bola não dar pulos
export const waveForce = ({ t }) =>
  clamp(Math.min((t - WAVE.warn) / 0.12, (WAVE.warn + WAVE.on - t) / 0.2), 0, 1);

export function tickPassive(dt) {
  if (!kind() || S.score[0] < PASSIVE.from) return;
  S.passiveTime += dt;
  const s = S.special;
  if (!s) return;
  const before = s.t;
  s.t += dt;
  TICKS[s.k](s, before);
}

// Como a barra ferida se move. Pela onda, ela treme de verdade em volta do lugar; pelas espadas, acompanha com a
// velocidade limitada e pinga por onde passa. "move" diz para onde os controles a levariam
export function hurtMove(move, dt) {
  const from = S.leftY - S.tremor;
  const to = move(from);
  S.tremor = S.hurt === "trêmula" ? shiver(S.passiveTime) : 0;
  if (S.hurt !== "lenta") return clamp(to + S.tremor, solidHeight(0) / 2, H - solidHeight(0) / 2);
  const y = from + clamp(to - from, -SWORDS.speed * dt, SWORDS.speed * dt);
  const last = S.blood.at(-1);
  if (!last || Math.abs(y - last.y) > 7) S.blood.push({ y, at: performance.now() });
  if (S.blood.length > 90) S.blood.shift();
  return y;
}
export const shiver = (t) => WAVE.tremor * (0.65 * Math.sin(t * 47) + 0.35 * Math.sin(t * 71));
