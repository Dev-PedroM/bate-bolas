// Abertura e tela inicial: espera o clique, toca a animação e depois mostra o menu com a bola girando.
import { S } from "../state.js";
import { beep } from "../audio.js";
import { $, clamp } from "../utils.js";
import { reducedMotion } from "./confetti.js";
import { renderTitle, T, titleView } from "./title-scene.js";

const WAIT_FRAME = 0.52; // instante mostrado enquanto espera o clique
const SOUNDS = [
  [0.27, 180, 0.05],
  [T.saque, 720, 0.12],
  [T.quique, 240, 0.08],
  [T.encaixe, 140, 0.35],
  [T.encaixe + 0.09, 660, 0.12],
  [T.encaixe + 0.2, 990, 0.2],
];

const canvas = $("title");
const ctx = canvas.getContext("2d");
let view, image;
let step = "wait"; // wait | play | menu
let startedAt = 0;
let lastTime = 0;
let drawn = null; // evita redesenhar uma imagem parada

function resize() {
  view = titleView(innerWidth, innerHeight);
  canvas.width = view.gw;
  canvas.height = view.gh;
  image = ctx.createImageData(view.gw, view.gh);
  drawn = null;
}

function paint(t) {
  if (t === drawn) return;
  drawn = t;
  renderTitle(t, view);
  const d = image.data;
  view.buf.forEach((v, i) => {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(v, 0, 1) * 255;
    d[i * 4 + 3] = 255;
  });
  ctx.putImageData(image, 0, 0);
}

function setStep(s) {
  step = s;
  $("home").dataset.step = s;
}

export function playIntro() {
  startedAt = performance.now();
  lastTime = 0;
  setStep("play");
}

// Vai direto ao menu, com o nome já montado
export function skipIntro() {
  startedAt = performance.now() - T.menu * 1000;
  setStep("menu");
}

function frame() {
  requestAnimationFrame(frame);
  if (S.screen !== "home") return;
  const t = (performance.now() - startedAt) / 1000;
  if (step === "wait") return paint(WAIT_FRAME);
  if (step === "play") {
    for (const [at, f, d] of SOUNDS) if (lastTime < at && t >= at && t - at < 0.2) beep(f, d);
    lastTime = t;
    if (t >= T.menu) setStep("menu");
  }
  // Com as animações desativadas no aparelho, a bola fica parada no menu
  paint(step === "menu" && reducedMotion.matches ? T.menu + 2 : t);
}

$("start").onclick = playIntro;
$("start-menu").onclick = skipIntro;
$("start-menu").hidden = !reducedMotion.matches;

// Durante a animação, um clique ou uma tecla adianta para o encaixe da bola
const hurry = () => {
  const ms = T.encaixe * 1000;
  if (step === "play" && performance.now() - startedAt < ms) startedAt = performance.now() - ms;
};
$("home").addEventListener("pointerdown", (e) => {
  if (!e.target.closest("button")) hurry();
});
addEventListener("keydown", (e) => {
  if ([" ", "Enter", "Escape"].includes(e.key) && S.screen === "home" && !e.repeat) hurry();
});

resize();
addEventListener("resize", resize);
new ResizeObserver(resize).observe(document.documentElement);
requestAnimationFrame(frame);
