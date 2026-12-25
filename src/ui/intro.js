// Tela inicial: PRESS START, abertura animada e menu, com a bola girando sem parar.
// O PRESS START existe porque os navegadores só liberam som depois de um toque ou tecla.
import { S } from "../state.js";
import { beep } from "../audio.js";
import { $, clamp } from "../utils.js";
import { drawPressStart } from "./art.js";
import { reducedMotion } from "./confetti.js";
import { renderTitle, T, titleView } from "./title-scene.js";

const SOUNDS = [
  [0.27, 180, 0.05],
  [T.saque, 720, 0.12],
  [T.quique, 240, 0.08],
  [T.encaixe, 140, 0.35],
  [T.encaixe + 0.09, 660, 0.12],
  [T.encaixe + 0.2, 990, 0.2],
];

const BLINK = 1.5; // o PRESS START pisca a cada 2 segundos: 1 aceso e 1 apagado
const MUSIC_DELAY = 0.5; // segundos entre a bola bater no nome e a música entrar

const canvas = $("title");
const ctx = canvas.getContext("2d");
let view, image;
let step = "start"; // start | play | menu
let startedAt = 0;
let lastTime = 0;

function resize() {
  view = titleView(innerWidth, innerHeight);
  canvas.width = view.gw;
  canvas.height = view.gh;
  image = ctx.createImageData(view.gw, view.gh);
}

function paint(t) {
  renderTitle(t, view, reducedMotion.matches);
  const d = image.data;
  view.buf.forEach((v, i) => {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(v, 0, 1) * 255;
    d[i * 4 + 3] = 255;
  });
  ctx.putImageData(image, 0, 0);
}

// Marca o começo da abertura e, a partir dele, a hora de a música entrar
function startClock(at) {
  startedAt = at;
  S.musicFrom = at + (T.encaixe + MUSIC_DELAY) * 1000;
}

function setStep(s) {
  step = s;
  $("home").dataset.step = s;
}

// Vai direto ao menu, com o nome já montado (link de sala)
export function skipIntro() {
  startClock(performance.now() - (T.menu + MUSIC_DELAY) * 1000);
  setStep("menu");
}

function pressStart() {
  if (step !== "start") return;
  startClock(performance.now());
  setStep("play");
}

function frame() {
  requestAnimationFrame(frame);
  if (S.screen !== "home") return;
  if (step === "start") {
    $("press-text").style.visibility = (performance.now() / 1000) % BLINK < BLINK / 2 ? "visible" : "hidden";
    return;
  }
  const t = (performance.now() - startedAt) / 1000;
  if (step === "play") {
    for (const [at, f, d] of SOUNDS) if (lastTime < at && t >= at && t - at < 0.2) beep(f, d);
    lastTime = t;
    if (t >= T.menu) setStep("menu");
  }
  paint(t);
}

// Durante a animação, um clique ou uma tecla adianta para o encaixe da bola
const hurry = () => {
  const ms = T.encaixe * 1000;
  if (step === "play" && performance.now() - startedAt < ms) startClock(performance.now() - ms);
};
$("home").addEventListener("pointerdown", (e) => {
  if (!e.target.closest("button")) hurry();
});
$("press").onclick = pressStart;
addEventListener("keydown", (e) => {
  if (step === "start") {
    // Esc e teclas de sistema não liberam o som, então não valem como START
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      /^(Escape|Tab|Shift|Control|Alt|Meta|CapsLock|F\d+)$/.test(e.key)
    )
      return;
    e.preventDefault();
    pressStart();
    return;
  }
  if ([" ", "Enter", "Escape"].includes(e.key) && S.screen === "home" && !e.repeat) hurry();
});

drawPressStart();
resize();
addEventListener("resize", resize);
new ResizeObserver(resize).observe(document.documentElement);
requestAnimationFrame(frame);
