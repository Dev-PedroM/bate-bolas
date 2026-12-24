import { S } from "../state.js";
import { EXTREME_MAX, LEVELS } from "../config.js";
import { isExtreme, isWithoutPowers, playerName } from "../game/rules.js";
import { send } from "../online.js";
import { $ } from "../utils.js";

export function showToast(t) {
  if (S.net && !S.net.my) send({ t: "note", x: t });
  S.toast = { t, life: 1.8 };
  $("live").textContent = t;
}

export function updatePowerInfo() {
  if (isWithoutPowers()) {
    $("pw").textContent = "Sem poderes";
    return;
  }
  $("pw").textContent = isExtreme()
    ? `Poderes: ${S.powerCount[0] + S.powerCount[1]}/${EXTREME_MAX}`
    : `Poderes: ${playerName(0)} ${S.powerCount[0]}, ${playerName(1)} ${S.powerCount[1]}`;
}

export function renderRecords() {
  if (S.net) return renderPing();
  const r = S.records[S.level] || { w: 0, r: 0 };
  $("rec").textContent =
    `${LEVELS[S.level].n}: ${r.w} ${r.w === 1 ? "vitória" : "vitórias"}, maior troca ${r.r}`;
}

export function renderPing() {
  if (S.net) {
    $("rec").hidden = false;
    $("rec").textContent = S.net.ping === null ? "" : `Conexão: ${S.net.ping} ms`;
  }
}
