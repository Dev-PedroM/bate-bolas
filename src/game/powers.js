import { S } from "../state.js";
import { beep, crumble, playTune, strike } from "../audio.js";
import { BLACKOUT, GOLDEN_CHANCE, H, ORB_LIFE, POWERS, POWER_TIME, SPLIT, TURBO, W } from "../config.js";
import { hasGolden, isExtreme, playerName, powerKinds, powerPool } from "../game/rules.js";
import { sendBall } from "../online.js";
import { announce, updatePowerInfo } from "../ui/hud.js";
import { clearPowerView } from "../ui/power-view.js";
import { applyTheme } from "../ui/theme.js";

export function gainPermanent(k, w) {
  S.permanent[k] = { t: 0, w };
  if (k === "ventania") S.permanent[k].dir = Math.random() < 0.5 ? -1 : 1;
  if (k === "turbo") {
    S.ball.vx *= TURBO;
    S.ball.vy *= TURBO;
    if (S.decoy) {
      S.decoy.vx *= TURBO;
      S.decoy.vy *= TURBO;
    }
    if (S.net) sendBall();
  }
}

// Anda com o tempo dos poderes que valem até o fim. No Apagão, o raio cai assim que ele é pego e a cada volta
export function tickPermanent(dt) {
  for (const k in S.permanent) {
    const p = S.permanent[k];
    const turns = (t) => Math.floor(t / BLACKOUT.every);
    const splits = (t) => Math.floor((t - SPLIT.warn) / SPLIT.every);
    if (k === "rachada" && splits(p.t + dt) > splits(p.t)) crumble(0.6);
    if (k === "apagao" && (p.t === 0 || turns(p.t + dt) > turns(p.t))) {
      S.strikeAt = performance.now();
      strike();
    }
    p.t += dt;
  }
}

export function spawnOrb() {
  const ks =
    hasGolden() && Math.random() < GOLDEN_CHANCE
      ? ["golden"]
      : isExtreme()
        ? ["roleta"]
        : [...powerKinds(), "roleta"];
  S.orb = {
    x: W * (0.38 + Math.random() * 0.24),
    y: 60 + Math.random() * (H - 120),
    k: ks[(Math.random() * ks.length) | 0],
    life: ORB_LIFE,
  };
  beep(900, 0.06);
}

export function collectOrb(w) {
  const k = S.orb.k;
  S.orb = null;
  S.powerCount[w]++;
  updatePowerInfo();
  if (k === "golden") {
    S.golden = true;
    applyTheme();
    announce("Golden point! Quem pontuar vence");
    playTune([523, 784, 1047, 1568]);
    return;
  }
  if (k === "roleta") {
    const o = powerPool();
    S.power = { k: o[(Math.random() * o.length) | 0], t: POWER_TIME, spin: 1, o, w };
    if (isExtreme()) S.drawn.push(S.power.k);
    announce(playerName(w) + ": roleta!");
  } else {
    S.power = { k, t: POWER_TIME, spin: 0, w };
    announce(`${playerName(w)}: ${POWERS[k].n}`);
  }
  beep(w ? 520 : 660, 0.08);
  setTimeout(() => beep(w ? 390 : 990, 0.1), 90);
}

export function resetPowers() {
  clearPowerView();
  S.powerCount = [0, 0];
  S.golden = false;
  applyTheme();
  S.permanent = {};
  S.drawn = [];
  S.power = null;
  S.orb = null;
  S.decoy = null;
  S.orbTimer = 5 + Math.random() * 5;
  updatePowerInfo();
}
