import { S } from "../state.js";
import { beep } from "../audio.js";
import {
  BALL_R,
  CURVE,
  CURVE_MAX_SLOPE,
  DECOY_GAP,
  DECOY_SLOPE,
  EXTREME_MAX,
  GOAL,
  H,
  OPPONENTS,
  ORB_RADIUS,
  PADDLE_W,
  PADDLE_X,
  POWERS,
  SETS,
  TICK,
  TURBO,
  W,
} from "../config.js";
import { endAct, isFalling, lastWord, tickCut, tickZap, weakSpeed, wound } from "../game/acts.js";
import { aiThink } from "../game/ai.js";
import { nextSet } from "../game/match.js";
import { endPassive, hurtMove, passiveHit, tickPassive } from "../game/passives.js";
import { paybackSpeed, startPayback, tickPayback } from "../game/payback.js";
import { collectOrb, gainPermanent, spawnOrb, tickPermanent } from "../game/powers.js";
import {
  barHeight,
  canCollect,
  isActive,
  isExtreme,
  isPvp,
  isWithoutPowers,
  playerName,
  touchesBar,
  windPush,
  withSets,
} from "../game/rules.js";
import { hasSeen, markMet, markSeen } from "../game/seen.js";
import { movePaddle } from "../input.js";
import { netTick, send, sendBall } from "../online.js";
import { throwConfetti } from "../ui/confetti.js";
import { startFinale } from "../ui/finale.js";
import { renderRecords, renderSets, announce } from "../ui/hud.js";
import { draw } from "../ui/render.js";
import { holdMessage, renderCampaignBar, showMessage, showOpponent } from "../ui/screens.js";
import { applyTheme } from "../ui/theme.js";
import { clamp, save } from "../utils.js";

export function serve(dir) {
  const a = (Math.random() - 0.5) * 1.1,
    sp = S.cfg.ball * (isActive("turbo") ? TURBO : 1);
  S.ball = {
    x: W / 2,
    y: H / 2,
    s: S.cfg.ball,
    vx: dir * sp * Math.cos(a),
    vy: sp * Math.sin(a),
    by: null,
    f: false,
    c: 0,
  };
  S.decoy = null;
  S.rally = 0;
  S.trail = [];
  S.delay = 0.9;
  S.aiPlan = H / 2;
  if (dir > 0) aiThink();
  if (S.net) {
    S.ballId++;
    sendBall();
  }
}

// Bola curva: aceleração contra o sentido vertical da bola; se ela sai quase reta, o lado é sorteado
export function curveFor(vx, vy) {
  const side = Math.abs(vy) < Math.abs(vx) * 0.05 ? (Math.random() < 0.5 ? -1 : 1) : -Math.sign(vy);
  return (side * CURVE * vx * vx) / W;
}

// Isca: sai do mesmo ponto e com o mesmo rastro, mais para cima ou mais para baixo que a bola
export function makeDecoy() {
  const { x, y, vx, vy } = S.ball,
    slope = vy / Math.abs(vx),
    options = [slope - DECOY_SLOPE, slope + DECOY_SLOPE].filter((k) => Math.abs(k) <= CURVE_MAX_SLOPE),
    k = options[(Math.random() * options.length) | 0];
  return { x, y, vx, vy: k * Math.abs(vx), trail: [...S.trail] };
}

export function hit(i) {
  const dir = i ? -1 : 1,
    h = barHeight(i),
    r = clamp((S.ball.y - (i ? S.rightY : S.leftY)) / (h / 2 + BALL_R), -1, 1),
    a = r * 1.05;
  S.ball.s = Math.min(S.cfg.max, S.ball.s * S.cfg.acc);
  S.ball.f = isActive("forca", i);
  const sp = S.ball.s * (S.ball.f ? 1.6 : 1) * (isActive("turbo") ? TURBO : 1);
  S.ball.vx = dir * sp * Math.cos(a);
  S.ball.vy = sp * Math.sin(a);
  S.ball.c = isActive("curva", i) ? curveFor(S.ball.vx, S.ball.vy) : 0;
  S.decoy = isActive("isca", i) ? makeDecoy() : null;
  S.ball.by = i;
  S.rally++;
  beep(S.ball.f ? 620 : i ? 360 : 460);
  passiveHit(i);
  if (i) S.aiPlan = H / 2;
  else aiThink();
  if (S.net) {
    S.ballId++;
    sendBall();
  }
}

export function scorePoint(i) {
  // "Sem pontos" do painel de testes; o build apaga esta linha
  if (import.meta.env.DEV && S.dev?.noScore) return serve(i ? -1 : 1);
  endPassive();
  const n = isActive("dobro") ? 2 : 1;
  S.score[i] = Math.min(GOAL, S.score[i] + n);
  beep(i && !isPvp() ? 140 : 720, 0.25);
  if (i === 0) wound();
  if (n > 1) announce(`+${n} para ${playerName(i)}`);
  const m = S.permanent.mortal,
    dead = !!m && m.w !== i;
  if (m && !dead) {
    delete S.permanent.mortal;
    gainPermanent("dobro", i);
    announce(`${playerName(i)}: sobreviveu! Agora tudo vale x2`);
  }
  if (S.mode === "arcade") {
    const r = (S.records[S.level] = S.records[S.level] || { w: 0, r: 0 });
    r.r = Math.max(r.r, S.rally);
  }
  if (dead || S.golden || S.score[i] >= GOAL) finishSet(i, dead);
  else {
    serve(i ? -1 : 1);
    if (i === 0) {
      lastWord();
      startPayback();
    }
  }
  if (S.mode === "arcade") {
    save("pp-recs", S.records);
    renderRecords();
  }
}

// Sem sets, a partida acaba aqui; com sets, só quando alguém ganha SETS deles
export function finishSet(i, dead) {
  if (i === 0 && endAct()) return;
  if (!withSets()) return finishMatch(i, dead);
  S.sets[i]++;
  renderSets();
  if (S.sets[i] >= SETS) return finishMatch(i, dead);
  const text = `${howItEnded(dead)}${playerName(i)} venceu o set por ${S.score[0]} a ${S.score[1]}`;
  nextSet();
  serve(i ? -1 : 1);
  S.delay = 0;
  if (S.net) send({ t: "set", sets: S.sets });
  announce(text);
}

export const VICTORY_TIME = 4.5; // segundos da cena de vitória do cenário: o museu leva isso para desabar

const howItEnded = (dead) => (S.golden ? "Golden point! " : dead ? "Ponto mortal! " : "");

export function finishMatch(i, dead) {
  const how = howItEnded(dead);
  if (S.mode === "camp") markMet(OPPONENTS[S.stage].m);
  S.phase = "end";
  S.winner = i;
  S.power = null;
  S.orb = null;
  S.decoy = null;
  S.permanent = {};
  S.golden = false;
  applyTheme();
  const [a, b] = withSets() ? S.sets : S.score;
  const placar = `${how}${a} a ${b}${withSets() ? " em sets" : ""}`;
  if (S.net) send({ t: "end", w: i, x: placar, sc: S.score, sets: S.sets });
  if (isPvp()) {
    showMessage(`${playerName(i)} venceu!`, placar, "Jogar de novo");
    if (!S.net || S.net.my === i) throwConfetti();
    return;
  }
  if (i && S.mode === "camp") {
    // perdeu na campanha: a barra dele explode, e a tela de derrota entra. Contra o último oponente, a campanha espera
    // ali mesmo, para tentar de novo; contra os outros, volta ao começo
    S.lost = { name: playerName(1), boss: !!OPPONENTS[S.stage].acts };
    announce(
      `${placar} contra ${S.lost.name}. ${S.lost.boss ? "Tente de novo." : "A campanha volta ao início."}`,
    );
    if (!S.lost.boss) S.stage = 0;
    save("bb-camp2", S.stage);
    startFinale(0);
    return;
  }
  if (i) {
    showMessage("Você perdeu", `${placar} contra o computador`, "Jogar de novo");
    return;
  }
  // no fim da campanha não há confetes aqui: a barra do último oponente explode, e a cena do campeão entra
  if (S.mode !== "camp" || S.stage < OPPONENTS.length - 1) throwConfetti();
  if (S.mode === "arcade") {
    S.records[S.level].w++;
    showMessage("Você venceu!", `${placar} no ${S.cfg.n.toLowerCase()}`, "Jogar de novo");
    return;
  }
  const beat = playerName(1);
  const { m } = OPPONENTS[S.stage];
  S.stage++;
  if (S.stage >= OPPONENTS.length) {
    S.stage = 0;
    save("bb-camp2", 0);
    announce(`Você venceu ${beat}!`);
    startFinale();
    return;
  }
  save("bb-camp2", S.stage);
  renderCampaignBar();
  showMessage("Você venceu!", `${beat} está fora. ${placar}`, "Próximo oponente", showOpponent);
  if (!hasSeen(m)) holdMessage(VICTORY_TIME, () => markSeen(m));
}

// Anda com a bola (ou a isca), com a curva e os quiques; devolve true se bateu na parede
// c: aceleração vertical, da curva ou do vento
export function moveBall(b, dt, c = b.c) {
  let bounced = false;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (c) {
    const max = Math.abs(b.vx) * CURVE_MAX_SLOPE;
    b.y += (c * dt * dt) / 2;
    b.vy = clamp(b.vy + c * dt, -max, max);
  }
  if (b.y < BALL_R) {
    b.y = 2 * BALL_R - b.y;
    b.vy = Math.abs(b.vy);
    bounced = true;
  }
  if (b.y > H - BALL_R) {
    b.y = 2 * (H - BALL_R) - b.y;
    b.vy = -Math.abs(b.vy);
    bounced = true;
  }
  return bounced;
}

// A isca só anda e some antes da barra do rival: não pontua, não rebate e não pega poderes
export function moveDecoy(dt) {
  moveBall(S.decoy, dt);
  const edge = PADDLE_X + PADDLE_W + DECOY_GAP;
  if (S.decoy.vx > 0 ? S.decoy.x >= W - edge : S.decoy.x <= edge) S.decoy = null;
}

export function step(dt) {
  const my = S.net ? S.net.my : -1,
    ease = 1 - Math.exp(-dt * 25);
  if (S.stun > 0)
    S.stun = Math.max(0, S.stun - dt); // atingido pelo raio do JOSÉLIO: a barra não obedece
  else S.leftY = my === 1 ? S.leftY + (S.net.y - S.leftY) * ease : hurtMove((y) => movePaddle(0, y, dt), dt);
  if (S.cut) return tickCut(dt);
  if (isPvp()) S.rightY = my === 0 ? S.rightY + (S.net.y - S.rightY) * ease : movePaddle(1, S.rightY, dt);
  else if (S.aiReact > 0) S.aiReact -= dt;
  else {
    const h = barHeight(1),
      g = clamp(S.aiPlan, h / 2, H - h / 2),
      v = (isFalling() ? weakSpeed() * paybackSpeed() : S.cfg.ai) * (S.ball.vx > 0 ? 1 : 0.6) * dt;
    S.rightY += clamp(g - S.rightY, -v, v);
  }
  // Contagem antes do saque e ao voltar da pausa: as barras se movem, o resto espera
  if (S.countdown > 0) {
    const n = Math.ceil(S.countdown / TICK);
    S.countdown -= dt;
    if (S.countdown <= 0) beep(880, 0.15);
    else if (Math.ceil(S.countdown / TICK) !== n) beep(440, 0.08);
    return;
  }
  S.actTime += dt;
  tickZap(dt);
  tickPayback(dt);
  // Poderes ativos e bolinhas de poder
  tickPermanent(dt);
  if (my === 1) {
    // quem entrou na sala só anima; as decisões chegam de quem criou
    if (S.power) {
      if (S.power.spin > 0) S.power.spin = Math.max(0.001, S.power.spin - dt);
      else S.power.t = Math.max(0, S.power.t - dt);
    }
    if (S.orb) S.orb.life = Math.max(0, S.orb.life - dt);
  } else {
    if (S.power) {
      if (S.power.spin > 0) {
        S.power.spin -= dt;
        if (S.power.spin <= 0) {
          announce(`${playerName(S.power.w)}: ${POWERS[S.power.k].n}`);
          beep(880, 0.12);
          if (isExtreme()) {
            const p = S.power;
            S.power = null;
            gainPermanent(p.k, p.w);
          }
        }
      } else if ((S.power.t -= dt) <= 0) {
        S.power = null;
        announce("Poder acabou");
        beep(300, 0.08);
      }
    }
    if (S.orb && (S.orb.life -= dt) <= 0) {
      S.orb = null;
      S.orbTimer = 4 + Math.random() * 5;
    }
    if (
      !S.orb &&
      !S.power &&
      !S.golden &&
      !isWithoutPowers() &&
      (!isExtreme() || S.powerCount[0] + S.powerCount[1] < EXTREME_MAX) &&
      S.delay <= 0 &&
      (S.orbTimer -= dt) <= 0
    )
      spawnOrb();
  }
  if (S.delay > 0) {
    S.delay -= dt;
    return;
  }
  if (S.decoy) moveDecoy(dt);
  tickPassive(dt);
  // A bola espera na barra do outro até o aparelho dele dizer se rebateu
  if (
    (my === 0 && S.ball.vx > 0 && S.ball.x >= W - PADDLE_X - PADDLE_W - BALL_R) ||
    (my === 1 && S.ball.vx < 0 && S.ball.x <= PADDLE_X + PADDLE_W + BALL_R)
  )
    return;
  const ox = S.ball.x;
  if (moveBall(S.ball, dt, S.ball.c + windPush())) beep(240, 0.03);
  const lx = PADDLE_X + PADDLE_W + BALL_R,
    rx = W - lx;
  if (my === 0 && S.ball.vx > 0 && S.ball.x > rx) S.ball.x = rx;
  else if (my === 1 && S.ball.vx < 0 && S.ball.x < lx) S.ball.x = lx;
  else if (S.ball.vx < 0 && ox >= lx && S.ball.x < lx && touchesBar(0)) {
    S.ball.x = lx;
    hit(0);
  } else if (S.ball.vx > 0 && ox <= rx && S.ball.x > rx && touchesBar(1)) {
    S.ball.x = rx;
    hit(1);
  }
  // Última fase: atrás do jogador há uma parede, e o oponente não pontua mais
  if (isFalling() && S.ball.x < BALL_R) {
    S.ball.x = 2 * BALL_R - S.ball.x;
    S.ball.vx = Math.abs(S.ball.vx);
    S.wall = { y: S.ball.y, at: performance.now() };
    beep(200, 0.06);
    aiThink();
  }
  if (
    my !== 1 &&
    S.orb &&
    S.ball.by !== null &&
    canCollect(S.ball.by) &&
    Math.hypot(S.ball.x - S.orb.x, S.ball.y - S.orb.y) < ORB_RADIUS + BALL_R
  ) {
    collectOrb(S.ball.by);
    S.orbTimer = 4 + Math.random() * 5;
  }
  if (my === 1) {
    if (S.ball.x > W + BALL_R * 2 && S.net.miss !== S.ballId) {
      S.net.miss = S.ballId;
      send({ t: "miss", n: S.ballId });
    }
  } else if (S.ball.x < -BALL_R * 2) scorePoint(1);
  else if (S.ball.x > W + BALL_R * 2) scorePoint(0);
}

// Trajetória da bola até a próxima barra, com os quiques nas paredes
export function ballPath() {
  let x = S.ball.x,
    y = S.ball.y,
    vx = S.ball.vx,
    vy = S.ball.vy;
  const pts = [[x, y]],
    tx = vx > 0 ? W - PADDLE_X - PADDLE_W - BALL_R : PADDLE_X + PADDLE_W + BALL_R;
  if ((tx - x) / vx < 0) return pts;
  // Com curva não há trechos retos: repete o movimento da bola em passos pequenos
  if (S.ball.c) {
    const b = { ...S.ball };
    for (let left = (tx - x) / vx; left > 0; left -= 1 / 240) {
      moveBall(b, Math.min(left, 1 / 240));
      pts.push([b.x, b.y]);
    }
    return pts;
  }
  for (let i = 0; i < 12; i++) {
    const tw = vy > 0 ? (H - BALL_R - y) / vy : vy < 0 ? (BALL_R - y) / vy : Infinity,
      tp = (tx - x) / vx;
    if (tp <= tw) {
      pts.push([tx, y + vy * tp]);
      break;
    }
    x += vx * tw;
    y += vy * tw;
    vy = -vy;
    pts.push([x, y]);
  }
  return pts;
}

export function frame(t) {
  const dt = Math.min(0.05, (t - S.lastFrame) / 1000 || 0);
  S.lastFrame = t;
  if (S.phase === "play") {
    const n = Math.max(1, Math.ceil(dt * 240));
    for (let i = 0; i < n && S.phase === "play"; i++) step(dt / n);
    if (S.delay <= 0 && S.countdown <= 0) {
      S.trail.push([S.ball.x, S.ball.y]);
      if (S.trail.length > 12) S.trail.shift();
      if (S.decoy) {
        S.decoy.trail.push([S.decoy.x, S.decoy.y]);
        if (S.decoy.trail.length > 12) S.decoy.trail.shift();
      }
    }
  }
  if (S.net) netTick(dt);
  draw();
  requestAnimationFrame(frame);
}
