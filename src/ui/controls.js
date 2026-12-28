import { S } from "../state.js";
import { LEVELS } from "../config.js";
import { resumeMatch, runMatch, startMatch, togglePause } from "../game/match.js";
import { inDuel, isPvp, playerName } from "../game/rules.js";
import { openLobby } from "../online.js";
import { ask, restartCampaign } from "../ui/confirm.js";
import { openGuide } from "../ui/guide.js";
import { openNamesDialog } from "../ui/names.js";
import { chooseLevel, enterMode, showMessage, showOpponent, showScreen } from "../ui/screens.js";
import { $, save } from "../utils.js";

$("levels").innerHTML = Object.entries(LEVELS)
  .map(([k, v]) => `<button id="lv-${k}" data-k="${k}">${v.n}</button>`)
  .join("");

$("levels").onclick = (e) => {
  const k = e.target.dataset.k;
  if (k) {
    chooseLevel(k);
    openGuide();
  }
};

$("modes").onclick = (e) => {
  const b = e.target.closest("button");
  if (b)
    b.dataset.m === "arcade"
      ? enterMode("arcade")
      : b.dataset.m === "online"
        ? openLobby()
        : openNamesDialog(b.dataset.m);
};

$("menu").onclick = () => {
  if (inDuel() && !S.leaving) {
    // primeiro clique avisa, o segundo sai
    S.phase = "pause";
    showMessage(
      "Sair da partida?",
      "O placar se perde, mas você volta neste oponente. Para sair, clique em Menu de novo.",
      "Continuar",
      runMatch,
    );
    S.leaving = true;
    return;
  }
  S.leaving = false;
  const home = () => showScreen("home");
  // DUELO no meio da partida e ONLINE a qualquer hora, porque sair fecha a sala
  if (!S.net && !(isPvp() && ["play", "pause"].includes(S.phase))) return home();
  if (S.phase === "play") togglePause(); // Cancelar deixa a partida pausada
  if (S.net)
    ask(
      "Sair do online?",
      `A sala fecha, e a partida acaba para você e ${playerName(1 - S.net.my)}.`,
      "Sair",
      home,
    );
  else ask("Sair do duelo?", "A partida acaba, e o placar se perde.", "Sair", home);
};

$("rules").onclick = () => {
  if (S.playAction === showOpponent) showOpponent();
  openGuide();
};

$("reset").onclick = () => restartCampaign(showOpponent);

$("g-play").onclick = () => {
  $("guide").close();
  S.phase === "pause" ? resumeMatch() : S.playAction === showOpponent ? showOpponent() : startMatch();
};

$("g-x").onclick = () => $("guide").close();

$("play").onclick = () => S.playAction();

$("pause").onclick = () => togglePause();

$("snd").onclick = () => {
  S.sound = !S.sound;
  $("snd").setAttribute("aria-pressed", S.sound);
};

$("sets").onclick = () => {
  S.bySets = !S.bySets;
  save("bb-sets", S.bySets);
  chooseLevel(S.level);
};

$("c-again").onclick = () => enterMode("camp");

$("c-home").onclick = () => showScreen("home");

// Tela cheia, onde o navegador permite: na tela inicial e, no jogo, só no celular deitado (ver responsive.css)
const fullButtons = [$("full-home"), $("full"), $("full-champ")];
for (const b of fullButtons) {
  b.hidden = !document.fullscreenEnabled;
  b.onclick = () => {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen({ navigationUI: "hide" });
    change.catch(() => {});
  };
}
document.addEventListener("fullscreenchange", () => {
  for (const b of fullButtons) b.setAttribute("aria-pressed", !!document.fullscreenElement);
});
