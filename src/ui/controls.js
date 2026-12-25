import { S } from "../state.js";
import { LEVELS } from "../config.js";
import { resumeMatch, runMatch, startMatch, togglePause } from "../game/match.js";
import { inDuel } from "../game/rules.js";
import { openLobby } from "../online.js";
import { openGuide } from "../ui/guide.js";
import { openNamesDialog } from "../ui/names.js";
import { chooseLevel, enterMode, showMessage, showOpponent, showScreen } from "../ui/screens.js";
import { $, cleanName, save } from "../utils.js";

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
      "Conta como derrota e a campanha recomeça. Para sair, clique em Menu de novo.",
      "Continuar",
      runMatch,
    );
    S.leaving = true;
    return;
  }
  if (inDuel()) {
    S.abandoned = S.stage > 0;
    S.stage = 0;
    save("bb-camp2", 0);
  }
  S.leaving = false;
  showScreen("home");
};

addEventListener("beforeunload", (e) => {
  if (inDuel() && S.stage) e.preventDefault();
});

$("rules").onclick = () => {
  if (S.playAction === showOpponent) showOpponent();
  openGuide();
};

$("reset").onclick = () => {
  S.stage = 0;
  save("bb-camp2", 0);
  showOpponent();
};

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

$("name").oninput = () => {
  S.heroName = cleanName($("name").value);
  save("bb-name", S.heroName);
};

$("name").onkeydown = (e) => {
  if (e.key === "Enter") $("name").blur();
};

$("c-again").onclick = () => enterMode("camp");

$("c-home").onclick = () => showScreen("home");

// Tela cheia, onde o navegador permite: na tela inicial e, no jogo, só no celular deitado (ver responsive.css)
const fullButtons = [$("full-home"), $("full")];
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
