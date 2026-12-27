import { S } from "../state.js";
import { BALL_R, H, TICK, W } from "../config.js";
import { ballPath } from "../game/engine.js";
import { isActive, isDark, isHidden, isPvp } from "../game/rules.js";
import {
  drawLastWord,
  drawLeftBar,
  drawReveal,
  drawRightBar,
  drawWall,
  drawWind,
  drawZap,
  flashPage,
} from "../ui/acts-view.js";
import {
  drawKite,
  drawPassive,
  drawPayback,
  drawShiver,
  drawWound,
  isKite,
  onBoss,
} from "../ui/passives-view.js";
import { drawAura, drawCards, drawOrb } from "../ui/power-view.js";
import { colors } from "../ui/theme.js";
import { $ } from "../utils.js";

export const canvas = $("c");

export const ctx = canvas.getContext("2d");

export function label(t, x, y, size, bg) {
  ctx.font = `400 ${size}px "Bate Bolas","Pixelify Sans",monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (bg) {
    const w = ctx.measureText(t).width + 16;
    const f = ctx.fillStyle;
    ctx.fillStyle = bg;
    ctx.fillRect(x - w / 2, y - size * 0.6, w, size * 1.2);
    ctx.fillStyle = f;
  }
  ctx.fillText(t, x, y);
}

// Bola e rastro; a isca usa o mesmo desenho para não se entregar
export function drawBall(b, trail) {
  const tl = S.ball.f ? trail : trail.slice(-6);
  tl.forEach((p, i) => {
    ctx.globalAlpha = ((i + 1) / tl.length) * (S.ball.f ? 0.45 : 0.3);
    ctx.fillRect(p[0] - BALL_R, p[1] - BALL_R, 2 * BALL_R, 2 * BALL_R);
  });
  ctx.globalAlpha = 1;
  ctx.fillRect(b.x - BALL_R, b.y - BALL_R, 2 * BALL_R, 2 * BALL_R);
}

export function draw() {
  // Apagão: a página some (game.css), e na quadra ficam só a barra do jogador e a bola
  const dark = isDark();
  document.documentElement.classList.toggle("blackout", dark);
  if (S.screen !== "game" || !canvas.width) return;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  const [ink, bg] = colors();
  ctx.fillStyle = dark ? "#000" : bg;
  ctx.fillRect(0, 0, W, H);
  if (dark) {
    if (!isHidden(0)) drawLeftBar(ctx, ink);
    drawZap(ctx, ink); // a luz do raio aparece até no escuro, para dar para desviar
    ctx.fillStyle = ink;
    return drawBall(S.ball, S.trail);
  }
  ctx.fillStyle = ink;
  for (let y = 10; y < H; y += 30) ctx.fillRect(W / 2 - 3, y, 6, 16);
  const pts = S.score[0] + " x " + S.score[1];
  if ($("pts").textContent !== pts) $("pts").textContent = pts;
  flashPage();
  drawWall(ctx, ink);
  drawWind(ctx, ink);
  drawPassive(ctx, [ink, bg]);
  drawPayback(ctx, [ink, bg]);
  ctx.fillStyle = ink;
  if (!isHidden(0) && !(S.blown && !S.blownSide)) {
    drawLeftBar(ctx, ink);
    drawWound(ctx);
    drawShiver(ctx, ink);
  }
  if (!isHidden(1) && !(S.blown && S.blownSide)) {
    drawRightBar(ctx, [ink, bg]);
    onBoss(ctx, (side) => {
      drawWound(ctx, side);
      drawShiver(ctx, ink, side);
    });
  }
  ctx.fillStyle = ink;
  if (S.phase !== "play" && S.phase !== "pause") return;
  if (S.cut) return drawReveal(ctx, label, [ink, bg]); // entre as fases não há bola na quadra
  drawLastWord(ctx, [ink, bg]);
  drawZap(ctx, ink);
  ctx.fillStyle = ink;
  // Previsão: a linha aparece assim que uma pessoa pega o poder, nos dois sentidos da bola
  if (
    S.ball.vx &&
    (S.net ? isActive("prev", S.net.my) : isActive("prev", 0) || (isPvp() && isActive("prev", 1)))
  ) {
    const p = ballPath();
    // riscos correndo para o alvo
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -(performance.now() / 14) % 24;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    for (const q of p.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // alvo: quatro cantos que abrem e fecham
    const d = BALL_R + 7 + Math.sin(performance.now() / 90) * 2;
    const ex = p[p.length - 1][0] - Math.sign(S.ball.vx) * 10; // na frente da barra
    const ey = p[p.length - 1][1];
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        ctx.fillRect(ex + sx * d - (sx > 0 ? 8 : 0), ey + sy * d - (sy > 0 ? 3 : 0), 8, 3);
        ctx.fillRect(ex + sx * d - (sx > 0 ? 3 : 0), ey + sy * d - (sy > 0 ? 8 : 0), 3, 8);
      }
  }
  // Poderes: a ficha e os cartões ficam atrás da bola, para nunca escondê-la
  const time = performance.now();
  drawAura(ctx, [ink, bg], time);
  drawOrb(ctx, [ink, bg], time);
  drawCards(ctx, [ink, bg], time, canvas.clientWidth);
  ctx.fillStyle = ink;
  if (S.decoy) drawBall(S.decoy, S.decoy.trail);
  if (isKite()) drawKite(ctx, [ink, bg], time);
  else drawBall(S.ball, S.trail);
  ctx.fillStyle = ink;
  if (S.countdown > 0 && S.phase === "play")
    label(String(Math.ceil(S.countdown / TICK)), W / 2, H * 0.3, 130, bg);
}
