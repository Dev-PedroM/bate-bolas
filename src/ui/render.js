import { S } from "../state.js";
import {
  BALL_R,
  H,
  ORB_RADIUS,
  PADDLE_W,
  PADDLE_X,
  POWERS,
  POWER_TIME,
  SHARED_POWERS,
  TICK,
  W,
} from "../config.js";
import { ballPath } from "../game/engine.js";
import { barHeight, isActive, isHidden, isPvp, playerName } from "../game/rules.js";
import { colors } from "../ui/theme.js";
import { $ } from "../utils.js";

export const canvas = $("c");

export const ctx = canvas.getContext("2d");

export function label(t, x, y, size, bg) {
  ctx.font = `600 ${size}px "Pixelify Sans","Courier New",monospace`;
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

// Texto que nunca fica menor que "min" pixels na tela e quebra em linhas; y é o centro da última linha se up=true
export function text(t, y, size, min, bg, up) {
  size = Math.max(size, (min * W) / (canvas.clientWidth || W));
  ctx.font = `600 ${size}px "Pixelify Sans","Courier New",monospace`;
  const lines = [""];
  for (const w of t.split(" ")) {
    const l = lines[lines.length - 1],
      n = l ? l + " " + w : w;
    if (l && ctx.measureText(n).width > W - 150) lines.push(w);
    else lines[lines.length - 1] = n;
  }
  const lh = size * 1.15;
  lines.forEach((l, i) => label(l, W / 2, y + (up ? i - lines.length + 1 : i) * lh, size, bg));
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
  if (S.screen !== "game" || !canvas.width) return;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  const [ink, bg] = colors();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ink;
  for (let y = 10; y < H; y += 30) ctx.fillRect(W / 2 - 3, y, 6, 16);
  const pts = S.score[0] + " x " + S.score[1];
  if ($("pts").textContent !== pts) $("pts").textContent = pts;
  const h0 = barHeight(0),
    h1 = barHeight(1);
  if (!isHidden(0)) ctx.fillRect(PADDLE_X, S.leftY - h0 / 2, PADDLE_W, h0);
  if (!isHidden(1)) ctx.fillRect(W - PADDLE_X - PADDLE_W, S.rightY - h1 / 2, PADDLE_W, h1);
  if (S.phase !== "play" && S.phase !== "pause") return;
  // Previsão: a linha aparece assim que uma pessoa pega o poder, nos dois sentidos da bola
  if (
    S.ball.vx &&
    (S.net ? isActive("prev", S.net.my) : isActive("prev", 0) || (isPvp() && isActive("prev", 1)))
  ) {
    const p = ballPath();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    for (const q of p.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const e = p[p.length - 1];
    ctx.strokeRect(e[0] - BALL_R - 3, e[1] - BALL_R - 3, 2 * BALL_R + 6, 2 * BALL_R + 6);
  }
  // Bolinha de poder
  if (S.orb && !(S.orb.life < 2 && ((S.orb.life * 8) | 0) % 2)) {
    const pr = ORB_RADIUS + Math.sin(S.orb.life * 7) * 3;
    ctx.beginPath();
    ctx.arc(S.orb.x, S.orb.y, pr, 0, 6.2832);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.fillStyle = ink;
    label(POWERS[S.orb.k].s, S.orb.x, S.orb.y + 1, POWERS[S.orb.k].s.length > 1 ? 23 : 30);
  }
  ctx.fillStyle = ink;
  if (S.decoy) drawBall(S.decoy, S.decoy.trail);
  drawBall(S.ball, S.trail);
  // Indicador dos poderes ativos
  const act = Object.keys(S.permanent);
  if (S.power) {
    const name =
      S.power.spin > 0
        ? "roleta: " + POWERS[S.power.o[((S.power.spin * 14) | 0) % S.power.o.length]].n
        : POWERS[S.power.k].n + (S.power.k === "prev" && S.power.w && !isPvp() ? " (erra menos)" : "");
    text(
      `${playerName(S.power.w)}: ${name}`,
      H - 40 - Math.max(20, (14 * W) / (canvas.clientWidth || W)) * 0.6,
      20,
      14,
      bg,
      true,
    );
    const f = S.power.spin > 0 ? 1 : S.power.t / POWER_TIME;
    ctx.fillRect(W / 2 - 90, H - 28, 180 * f, 6);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 90, H - 28, 180, 6);
  } else if (act.length)
    text(
      act
        .map(
          (k) =>
            (isPvp() && !SHARED_POWERS.includes(k) ? playerName(S.permanent[k].w).slice(0, 8) + ": " : "") +
            POWERS[k].n,
        )
        .join(" + "),
      H - 28,
      20,
      13,
      bg,
      true,
    );
  if (S.golden) text("GOLDEN POINT: quem pontuar vence!", 50, 26, 16, bg);
  else if (S.toast && S.countdown <= 0) {
    ctx.globalAlpha = Math.min(1, S.toast.life * 2);
    text(S.toast.t, 70, 24, 16, bg);
    ctx.globalAlpha = 1;
  }
  if (S.countdown > 0 && S.phase === "play")
    label(String(Math.ceil(S.countdown / TICK)), W / 2, H * 0.3, 130, bg);
}
