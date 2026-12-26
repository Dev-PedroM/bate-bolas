// Ponto de entrada: carrega estilos e controles e liga o jogo.
import "./styles/base.css";
import "./styles/screens.css";
import "./styles/game.css";
import "./styles/dialogs.css";
import "./styles/responsive.css";
import "./styles/skin.css";
import "./input.js";
import "./ui/controls.js";
import "./ui/names.js";
import { frame } from "./game/engine.js";
import { startMusic } from "./music.js";
import { openLobby } from "./online.js";
import { S } from "./state.js";
import { skipIntro } from "./ui/intro.js";
import { drawLogo } from "./ui/logo.js";
import "./ui/skin.js";
import "./ui/stadium.js";
import { canvas, draw } from "./ui/render.js";
import { showScreen } from "./ui/screens.js";

startMusic();
new ResizeObserver(drawLogo).observe(document.getElementById("area"));
showScreen("home");

// Link de convite: pula a abertura e abre direto na sala
const openInvite = () => {
  const room = /^#sala=([A-Za-z]{5})$/.exec(location.hash);
  if (!room || S.screen !== "home") return;
  skipIntro();
  openLobby(room[1].toUpperCase());
};
openInvite();
addEventListener("hashchange", openInvite); // link colado numa aba em que o jogo já estava aberto

new ResizeObserver(() => {
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  draw();
}).observe(canvas);
requestAnimationFrame(frame);

// Painel de testes (F2): o build apaga este trecho, então ele nunca vai para o site
if (import.meta.env.DEV) import("./dev/panel.js");
