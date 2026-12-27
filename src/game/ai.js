import { S } from "../state.js";
import { BALL_R, H, ORB_RADIUS, PADDLE_W, PADDLE_X, SLIP, W } from "../config.js";
import { isHolding } from "../game/acts.js";
import { barHeight, canCollect, isActive, isPvp } from "../game/rules.js";
import { clamp, gauss } from "../utils.js";

// Onde a bola chega na vertical, já contando os quiques nas paredes
export function predictLanding(y, vy, t) {
  const a = H - 2 * BALL_R,
    raw = y - BALL_R + vy * t,
    m = ((raw % (2 * a)) + 2 * a) % (2 * a);
  return { y: BALL_R + (m > a ? 2 * a - m : m), hits: Math.abs(Math.floor(raw / a)) };
}

export function aiThink() {
  if (isPvp()) return;
  const sharp = isActive("prev", 1),
    h = barHeight(1),
    rx = W - PADDLE_X - PADDLE_W - BALL_R;
  S.aiReact = sharp ? 0 : S.cfg.wait;
  const p = predictLanding(S.ball.y, S.ball.vy, (rx - S.ball.x) / S.ball.vx);
  const sp = Math.hypot(S.ball.vx, S.ball.vy),
    miss = gauss() * S.cfg.err * (sharp ? 0.25 : 1) * (sp / 700) * (1 + 0.6 * p.hits);
  // Às vezes o computador tenta acertar a bolinha de poder
  if (S.orb && canCollect(1) && Math.random() < S.cfg.orb) {
    let br = null,
      bd = ORB_RADIUS;
    for (let r = -0.85; r <= 0.86; r += 0.05) {
      const d = Math.abs(predictLanding(p.y, Math.tan(r * 1.05) * 1000, (rx - S.orb.x) / 1000).y - S.orb.y);
      if (d < bd) {
        bd = d;
        br = r;
      }
    }
    if (br !== null) {
      S.aiPlan = p.y - br * (h / 2 + BALL_R) + miss * 0.6;
      return;
    }
  }
  let best = 0,
    far = -1;
  for (const r of [-0.9, -0.5, 0, 0.5, 0.9]) {
    const q = predictLanding(p.y, Math.tan(r * 1.05) * 1000, (W - 2 * (PADDLE_X + PADDLE_W + BALL_R)) / 1000),
      d = Math.abs(q.y - S.leftY);
    if (d > far) {
      far = d;
      best = r;
    }
  }
  // com cuidado, a bola bate perto do meio, mas fora do buraco da barra rachada
  if (isHolding()) S.aiPlan = p.y - Math.sign(best || 1) * (SLIP + 18) + clamp(miss * 0.3, -8, 8);
  else S.aiPlan = p.y - ((best * S.cfg.aim * h) / 2) * 0.8 + miss;
}
