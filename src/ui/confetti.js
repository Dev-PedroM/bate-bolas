import { playTune } from "../audio.js";
import { $ } from "../utils.js";

// Confetes: a única cor do jogo aparece na vitória
export const confettiCanvas = $("conf");

export const confettiCtx = confettiCanvas.getContext("2d");

export const CONFETTI_COLORS = ["#ff3b5c", "#ffc400", "#19c37d", "#2f8bff", "#b05cff"];

let bits = [];

let cfOn = false;

let cfLast = 0;

export const reducedMotion = matchMedia("(prefers-reduced-motion:reduce)");

// quiet: sem a musiquinha, para não brigar com a trilha
export function throwConfetti(big, quiet) {
  if (!quiet) playTune(big ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 659, 784, 1047]);
  confettiCanvas.width = innerWidth;
  confettiCanvas.height = innerHeight;
  confettiCanvas.hidden = false;
  const n = reducedMotion.matches ? 60 : Math.min(260, 90 + innerWidth / 8) * (big ? 1.5 : 1);
  bits = Array.from({ length: n | 0 }, () => ({
    x: Math.random() * confettiCanvas.width,
    y: reducedMotion.matches
      ? Math.random() * confettiCanvas.height
      : -20 - Math.random() * confettiCanvas.height * (big ? 1.6 : 0.8),
    vx: (Math.random() - 0.5) * 80,
    vy: 220 + Math.random() * 220,
    s: 6 + ((Math.random() * 3) | 0) * 3,
    p: Math.random() * 6,
    c: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
  }));
  if (reducedMotion.matches) {
    paintConfetti(0);
    setTimeout(clearConfetti, 2500);
    return;
  }
  if (!cfOn) {
    cfOn = true;
    cfLast = performance.now();
    requestAnimationFrame(confettiFrame);
  }
}

export function clearConfetti() {
  bits = [];
  confettiCanvas.hidden = true;
}

export function paintConfetti(dt) {
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  for (const b of bits) {
    b.p += dt * 5;
    b.x += (b.vx + Math.sin(b.p) * 50) * dt;
    b.y += b.vy * dt;
    confettiCtx.fillStyle = b.c;
    const w = Math.max(3, Math.round((Math.abs(Math.cos(b.p)) * b.s) / 3) * 3);
    confettiCtx.fillRect(Math.round(b.x / 3) * 3, Math.round(b.y / 3) * 3, w, b.s);
  }
}

export function confettiFrame(t) {
  paintConfetti(Math.min(0.05, (t - cfLast) / 1000));
  cfLast = t;
  bits = bits.filter((b) => b.y < confettiCanvas.height + 20);
  if (bits.length) requestAnimationFrame(confettiFrame);
  else {
    cfOn = false;
    confettiCanvas.hidden = true;
  }
}

// A próxima partida começa sem confetes caindo
export function stopConfetti() {
  bits = [];
}
