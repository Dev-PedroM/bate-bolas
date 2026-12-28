import { S } from "../state.js";
import { beep } from "../audio.js";
import { H, TICK } from "../config.js";
import { serve } from "../game/engine.js";
import { firstAct } from "../game/acts.js";
import { resetPassive } from "../game/passives.js";
import { mapForMatch } from "../game/maps.js";
import { resetPowers } from "../game/powers.js";
import { drags } from "../input.js";
import { send } from "../online.js";
import { stopConfetti } from "../ui/confetti.js";
import { renderSets } from "../ui/hud.js";
import { showMapButton } from "../ui/maps.js";
import { showMessage } from "../ui/screens.js";
import { $, save } from "../utils.js";

// Celular deitado: a quadra ocupa a tela, com placar e botões nas laterais
export const phoneLandscape = matchMedia("(orientation:landscape) and (max-height:500px)");

export function runMatch() {
  stopConfetti();
  S.leaving = false;
  S.phase = "play";
  $("msg").hidden = true;
  $("area").classList.add("playing");
  $("court").className = "on";
  $("pause").disabled = false;
  $("pause").textContent = "Pausar";
  $("court").focus({ preventScroll: true });
  S.countdown = 3 * TICK;
  beep(440, 0.08);
  if (phoneLandscape.matches) scrollTo(0, 0);
}

export function resetMatch() {
  S.score = [0, 0];
  S.sets = [0, 0];
  firstAct();
  resetPassive();
  S.rightY = S.leftY = H / 2;
  S.target = [null, null];
  drags.clear();
  resetPowers();
}

// Próximo set: zera placar e poderes. As barras ficam onde estão, para ninguém perder o dedo ou o mouse
export function nextSet() {
  S.score = [0, 0];
  resetPowers();
  renderSets();
  if (S.phase === "pause") showPaused();
  else runMatch();
}

export function startMatch() {
  if (S.net && S.net.my) return;
  if (S.mode === "camp") {
    save("bb-camp2", S.stage ? -1 : 0);
    S.abandoned = false;
    // campanha nova: a vitória falsa contra o último oponente volta a acontecer
    if (!S.stage) {
      S.known = false;
      save("bb-boss", false);
    }
  }
  mapForMatch();
  showMapButton();
  resetMatch();
  serve(Math.random() < 0.5 ? -1 : 1);
  S.delay = 0;
  if (S.net) send({ t: "start", lv: S.level, noPow: S.net.noPow, bySets: S.bySets, map: S.map });
  runMatch();
}

// Continuar depois da pausa: online, quem criou a sala dá a partida nos dois aparelhos
export function resumeMatch() {
  if (S.phase !== "pause") return;
  if (S.net && S.net.my) {
    send({ t: "resume" });
    return;
  }
  if (S.net) send({ t: "run" });
  runMatch();
}

function showPaused() {
  showMessage("Pausado", "", "Continuar", resumeMatch);
}

export function togglePause(far) {
  if (S.phase === "play" && S.net && far !== true) send({ t: "pause" });
  if (S.phase === "play") {
    S.phase = "pause";
    showPaused();
  } else if (S.phase === "pause") resumeMatch();
}
