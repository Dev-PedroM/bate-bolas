import { S } from "../state.js";
import { EXTREME_MAX, LEVELS, SETS } from "../config.js";
import { isExtreme, isWithoutPowers, playerName, withSets } from "../game/rules.js";
import { send } from "../online.js";
import { $ } from "../utils.js";

// Avisos da partida só para leitores de tela: na quadra aparecem apenas os poderes ativos, embaixo
export function announce(t) {
  if (S.net && !S.net.my) send({ t: "note", x: t });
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

// Quadrados embaixo do placar: um para cada set que falta ganhar, cheios conforme cada lado vence
export function renderSets() {
  for (const i of [0, 1]) {
    const box = $("s" + i);
    box.hidden = !withSets();
    box.innerHTML = Array.from(
      { length: SETS },
      (_, n) => `<i${n < S.sets[i] ? ' class="won"' : ""}></i>`,
    ).join("");
    box.setAttribute("aria-label", `${playerName(i)}: ${S.sets[i]} de ${SETS} sets`);
  }
  $("sets").setAttribute("aria-pressed", withSets());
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
