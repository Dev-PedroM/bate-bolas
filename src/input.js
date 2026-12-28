import { S } from "./state.js";
import { H } from "./config.js";
import { togglePause } from "./game/match.js";
import { isActive, isExtreme, isPvp, solidHeight } from "./game/rules.js";
import { mouseTarget, TOUCH_GAIN } from "./sensitivity.js";
import { canvas } from "./ui/render.js";
import { clamp } from "./utils.js";

// Barra controlada por uma pessoa: teclado, mouse ou toque
export const keys = {};

export function movePaddle(i, y, dt) {
  const d = isPvp() && !S.net ? (i ? ["arrowup", "arrowdown"] : ["w", "s"]) : null;
  const k = d
    ? (keys[d[1]] ? 1 : 0) - (keys[d[0]] ? 1 : 0)
    : (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (k) {
    y += (isActive("invert", 1 - i) ? -k : k) * (isExtreme() ? 950 : 720) * dt;
    S.target[i] = null;
  } else if (S.target[i] !== null) y = S.target[i];
  return clamp(y, solidHeight(i) / 2, H - solidHeight(i) / 2);
}

// Girar o aparelho no meio da partida pausa o jogo
matchMedia("(orientation:landscape)").addEventListener("change", () => {
  drags.clear();
  if (S.phase === "play") togglePause();
  scrollTo(0, 0);
});

export const MOVE_KEYS = ["w", "s", "arrowup", "arrowdown"];

addEventListener("keydown", (e) => {
  if (S.screen !== "game" || document.querySelector("dialog[open]") || e.target.type === "range") return;
  const k = e.key.toLowerCase();
  if (MOVE_KEYS.includes(k)) {
    keys[k] = true;
    e.preventDefault();
  } else if (k === " " && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    if (!e.repeat) S.phase === "play" ? togglePause() : S.playAction();
  }
});

addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});

// Mouse: a barra segue o cursor (menos no PvP). Toque: arraste em qualquer lugar; no PvP, cada metade da tela move uma barra.
export const drags = new Map();

addEventListener("pointermove", (e) => {
  if (S.phase !== "play") return;
  const r = canvas.getBoundingClientRect(),
    k = H / r.height;
  if (e.pointerType === "mouse") {
    if (!isPvp() || S.net) {
      const i = S.net ? S.net.my : 0,
        middle = r.top + r.height / 2,
        y = mouseTarget((e.clientY - r.top) * k, S.sensitivity, Math.min(middle, innerHeight - middle) * k);
      S.target[i] = isActive("invert", 1 - i) ? H - y : y;
    }
    return;
  }
  const d = drags.get(e.pointerId);
  if (!d) return;
  const h = solidHeight(d.i) / 2;
  S.target[d.i] = clamp(
    (S.target[d.i] ?? (d.i ? S.rightY : S.leftY)) +
      (e.clientY - d.y) * k * TOUCH_GAIN * (S.sensitivity / 100) * (isActive("invert", 1 - d.i) ? -1 : 1),
    h,
    H - h,
  );
  d.y = e.clientY;
});

addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" && !e.target.closest("button"))
    drags.set(e.pointerId, {
      y: e.clientY,
      i: S.net ? S.net.my : isPvp() && e.clientX > innerWidth / 2 ? 1 : 0,
    });
});

// Botão direito: o menu do navegador cobriria a quadra e deixaria a barra parada
addEventListener("contextmenu", (e) => {
  if (S.screen === "game") e.preventDefault();
});

for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => drags.delete(e.pointerId));

document.addEventListener(
  "touchmove",
  (e) => {
    if (S.phase === "play" && e.cancelable && !e.target.closest?.("button")) e.preventDefault();
  },
  { passive: false },
);

addEventListener("blur", () => {
  for (const k in keys) keys[k] = false;
  if (S.phase === "play" && !S.net) togglePause();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && S.phase === "play") togglePause();
});
