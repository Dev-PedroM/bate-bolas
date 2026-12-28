import { S } from "../state.js";
import { LEVELS, OPPONENTS } from "../config.js";
import { resetMatch, startMatch } from "../game/match.js";
import { isPvp, playerName } from "../game/rules.js";
import { leaveOnline, send } from "../online.js";
import { startChampion } from "../ui/champion.js";
import { startDefeat } from "../ui/defeat.js";
import { renderRecords, updatePowerInfo } from "../ui/hud.js";
import { showMapButton } from "../ui/maps.js";
import { applyTheme } from "../ui/theme.js";
import { $, save } from "../utils.js";

// Telas
export function showScreen(s) {
  if (s !== "game" && S.net) leaveOnline();
  // sair no meio da vitória falsa é sair no meio da luta: a campanha recomeça
  if (s === "home" && S.fake) {
    S.fake = false;
    S.stage = 0;
    save("bb-camp2", 0);
  }
  S.screen = s;
  $("home").hidden = s !== "home";
  $("champ").hidden = s !== "champ";
  $("lost").hidden = s !== "lost";
  $("area").hidden = s !== "game";
  if (s !== "game") {
    S.phase = "menu";
    S.golden = false;
    document.documentElement.classList.remove("ext", "gold");
  }
  if (s === "home")
    $("campsub").textContent = S.stage
      ? `Continuar: oponente ${S.stage + 1} de ${OPPONENTS.length}`
      : S.abandoned
        ? "Você saiu no meio da partida: recomece do início"
        : `Vença ${OPPONENTS.length} oponentes seguidos`;
  if (s === "champ") startChampion();
  if (s === "lost") startDefeat();
  scrollTo(0, 0);
}

export function enterMode(m) {
  $("powsw").hidden = true;
  for (const b of $("levels").children) b.disabled = !!S.net && S.net.my === 1;
  S.mode = m;
  showMapButton();
  showScreen("game");
  $("camp").hidden = $("reset").hidden = m !== "camp";
  $("levels").hidden = m === "camp";
  $("sets").hidden = m !== "arcade"; // no DUELO e no ONLINE, a escolha vem antes da partida
  $("rec").hidden = m !== "arcade";
  $("rules").hidden = m !== "camp" && !S.net;
  $("help").textContent = S.net
    ? "Mouse, dedo, W/S ou setas movem a sua barra. Espaço pausa para os dois."
    : isPvp()
      ? "Jogador 1: W e S. Jogador 2: setas. No toque, cada um arrasta no seu lado. Espaço pausa. Clique em um modo para ver as regras."
      : "Mouse, dedo, W/S ou setas movem a barra. Espaço pausa." +
        (m === "arcade" ? " Clique em um modo para ver as regras e os poderes." : "");
  if (m === "camp") showOpponent();
  else chooseLevel(S.lastLevel);
}

export function showMessage(b, s, p, act = startMatch) {
  S.playAction = act;
  $("play").hidden = !!S.net && S.net.my === 1 && S.phase !== "pause";
  $("big").textContent = b;
  $("sub").textContent = s;
  $("play").textContent = p;
  $("play").disabled = $("rules").disabled = false;
  $("msg").hidden = false;
  $("area").classList.remove("playing");
  $("court").className = "";
  $("pause").disabled = S.phase !== "pause";
  // trocar recomeça a partida: no meio dela, só escolhendo a dificuldade de novo
  $("sets").disabled = $("mapsw").disabled = S.phase === "pause";
  $("pause").textContent = S.phase === "pause" ? "Continuar" : "Pausar";
}

// Vitória na campanha: na primeira vez, o botão só aparece depois de `seconds`, para a cena passar inteira. As regras
// também esperam, porque o Jogar de lá pularia a cena
export function holdMessage(seconds, done) {
  const act = S.playAction;
  const wait = () => {};
  S.playAction = wait;
  $("play").disabled = $("rules").disabled = true;
  setTimeout(() => {
    if (S.playAction !== wait || S.screen !== "game") return; // saiu ou recomeçou no meio
    S.playAction = act;
    $("play").disabled = $("rules").disabled = false;
    done();
  }, seconds * 1000);
}

export function applyLevel(k, x) {
  S.level = k;
  S.cfg = { ...LEVELS[k], ...x };
  applyTheme();
  for (const b of $("levels").children) b.setAttribute("aria-pressed", b.dataset.k === k);
  $("n0").textContent = playerName(0);
  $("n1").textContent = playerName(1);
  renderRecords();
  updatePowerInfo();
}

export function chooseLevel(k) {
  if (S.net && !S.net.my) send({ t: "cfg", lv: k, noPow: S.net.noPow, bySets: S.bySets, map: S.map });
  if (S.net) {
    $("powsw").textContent = "Poderes: " + (S.net.noPow ? "desligados" : "ligados");
    $("powsw").hidden = S.net.my === 1;
  }
  S.lastLevel = k;
  applyLevel(k);
  S.phase = "menu";
  resetMatch();
  showMessage(
    k === "extremo" ? "Extremo" : S.cfg.n,
    S.net && S.net.my
      ? `${playerName(0)} escolhe a dificuldade e começa. Você é a barra da direita`
      : isPvp()
        ? `${playerName(0)} na esquerda, ${playerName(1)} na direita`
        : k === "extremo"
          ? "Sua barra encolhe e a bola não para de acelerar"
          : "Você é a barra da esquerda",
    "Jogar",
  );
}

export function showOpponent() {
  const o = OPPONENTS[S.stage];
  S.rival = o.m;
  applyLevel(o.lv, o.x);
  S.phase = "menu";
  resetMatch();
  renderCampaignBar();
  showMessage(o.n, o.d, "Jogar");
}

export function renderCampaignBar() {
  $("camp").innerHTML = OPPONENTS.map(
    (o, i) =>
      `<li class="${i < S.stage ? "done" : i === S.stage ? "now" : ""}"${i === S.stage ? ' aria-current="step"' : ""}><i>${i < S.stage ? "✓" : i + 1}</i><b>${i > S.stage ? "???" : o.n}</b><span class="sr">${i > S.stage ? "oponente secreto" : i < S.stage ? "vencido" : "oponente atual"}</span></li>`,
  ).join("");
  $("reset").disabled = !S.stage;
  $("reset").hidden = !S.stage;
}
