// Ponto de entrada: carrega estilos e controles e liga o jogo.
import "./styles/base.css";
import "./styles/screens.css";
import "./styles/game.css";
import "./styles/dialogs.css";
import "./styles/responsive.css";
import "./input.js";
import "./ui/controls.js";
import "./ui/names.js";
import { frame } from "./game/engine.js";
import { openLobby } from "./online.js";
import { drawRacket, drawTrophy } from "./ui/art.js";
import { canvas, draw } from "./ui/render.js";
import { showScreen } from "./ui/screens.js";

drawRacket();
drawTrophy();
showScreen("home");

// Link de convite: abre direto na sala
const room = /^#sala=([A-Za-z]{5})$/.exec(location.hash);
if (room) openLobby(room[1].toUpperCase());

new ResizeObserver(() => {
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  draw();
}).observe(canvas);
requestAnimationFrame(frame);

// Painel de testes (F2): o build apaga este trecho, então ele nunca vai para o site
if (import.meta.env.DEV) import("./dev/panel.js");
