// A cara da logo nos botões e nas caixas: recortes em degraus, riscos de velocidade e a bola que marca a opção.
// As cores e posições ficam em styles/skin.css.
import { S } from "../state.js";
import { $ } from "../utils.js";
import { reducedMotion } from "./confetti.js";
import { drawBall } from "./title-scene.js";

const root = document.documentElement;
// As mesmas telas pequenas do fim de styles/skin.css
const phone = matchMedia("(max-width: 560px), (orientation: landscape) and (max-height: 500px)");
const hash = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
const polygon = (left, right) =>
  `polygon(${[...left, ...right.reverse()].map((p) => p.join(" ")).join(",")})`;

// Barra inclinada, em degraus. tail: a ponta esquerda se desfaz em riscos de até "tail" pixels
function barClip(rows, slope, tail) {
  const left = [];
  const right = [];
  for (let i = 0; i < rows; i++) {
    const cut = (rows - 1 - i) * slope + (i % 3 === 2 ? tail : Math.round(hash(4 + i) * tail * 0.8));
    const top = `${((i / rows) * 100).toFixed(2)}%`;
    const bottom = `${(((i + 1) / rows) * 100).toFixed(2)}%`;
    left.push([`${cut}px`, top], [`${cut}px`, bottom]);
    right.push([`calc(100% - ${i * slope}px)`, top], [`calc(100% - ${i * slope}px)`, bottom]);
  }
  return polygon(left, right);
}
// Bordas que se desfazem em riscos e correm com o tempo, para as caixas e o menu
function jagClip(t, depth, bothSides) {
  const left = [];
  const right = [];
  const h = 5;
  const wave = (i, k) =>
    Math.round(
      (hash(i * 3.1 + k) ** 2 * 0.85 + (Math.sin(t * (1 + hash(i + k) * 2) + i) + 1) * 0.075) * depth,
    );
  for (let i = 0; i < 260; i++) {
    const top = `${i * h}px`;
    const bottom = `${(i + 1) * h}px`;
    left.push([`${wave(i, 1)}px`, top], [`${wave(i, 1)}px`, bottom]);
    const r = bothSides ? `calc(100% - ${wave(i, 7)}px)` : "100%";
    right.push([r, top], [r, bottom]);
  }
  return polygon(left, right);
}
root.style.setProperty("--bar", barClip(12, 1.5, 0));
root.style.setProperty("--bar-tail", barClip(12, 1.5, 30));
root.style.setProperty("--bar-tail-small", barClip(12, 1.2, 12));

// ----- Bola de tênis -----
const SIZE = 19;
function paintBall(canvas, spin) {
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, SIZE, SIZE);
  const px = (x, y, v) => {
    const n = Math.round(v * 255);
    c.fillStyle = `rgb(${n},${n},${n})`;
    c.fillRect(x, y, 1, 1);
  };
  drawBall(px, SIZE / 2 - 0.5, SIZE / 2 - 0.5, 8, spin);
}
const newCanvas = () => Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE });
const ball = newCanvas();
ball.id = "ball";
ball.className = "px";
ball.hidden = true;
ball.setAttribute("aria-hidden", "true");
document.body.append(ball);
// a mesma bola, parada, para os sets e a barra de sensibilidade
const still = newCanvas();
paintBall(still, 0.6);
root.style.setProperty("--ball", `url(${still.toDataURL()})`);

// ----- Opção marcada -----
// Só ações: os botões de liga e desliga (aria-pressed) mostram o próprio estado
export const isChoice = (b) =>
  b &&
  !b.disabled &&
  !b.matches(".hit, #press, #dev *, [aria-pressed], #levels *, .pick *, header *, #info *");
const visible = (el) => el.getClientRects().length > 0;
let active = null;
let x = 0;
let y = 0;
let lastJag = 0;

for (const type of ["pointerover", "focusin", "pointerdown"])
  document.addEventListener(type, (e) => {
    const b = e.target.closest?.("button");
    if (isChoice(b)) active = b;
  });

// Tela ou caixa em que a bola deve estar agora, ou null
function context() {
  const dialog = document.querySelector("dialog[open]");
  if (dialog) return dialog;
  if (S.screen === "home") return $("home").dataset.step === "menu" ? $("modes") : null;
  return S.screen === "game" && S.phase !== "play" ? $("msg") : null;
}

function frame(now) {
  requestAnimationFrame(frame);
  const place = context();
  if (!lastJag || (place && !reducedMotion.matches && now - lastJag > 90)) {
    lastJag = now;
    root.style.setProperty("--jag", jagClip(now / 700, phone.matches ? 12 : 46, true));
    root.style.setProperty("--jag-left", jagClip(now / 700, 90, false));
  }
  if (place && !(active && place.contains(active) && !active.disabled && visible(active))) {
    const choices = [...place.querySelectorAll("button")].filter((b) => isChoice(b) && visible(b));
    active = choices.find((b) => b.matches(".main")) ?? choices[0] ?? null;
  }
  const chosen = place ? active : null;
  const old = document.querySelector("button.sel");
  if (old !== chosen) {
    old?.classList.remove("sel");
    chosen?.classList.add("sel");
  }
  ball.hidden = !chosen;
  if (!chosen) return;
  // dentro da caixa aberta; fora dela, a caixa ficaria por cima da bola
  const parent = place.tagName === "DIALOG" ? place : document.body;
  const jump = ball.parentNode !== parent;
  if (jump) parent.append(ball);
  const r = chosen.getBoundingClientRect();
  const size = phone.matches ? Math.max(24, Math.min(r.height * 0.62, 42)) : clampSize(r.height * 0.86);
  const cx = r.left + parseFloat(getComputedStyle(chosen).paddingLeft) * 0.44;
  const k = jump ? 1 : 0.32;
  x += (cx - size / 2 - x) * k;
  y += (r.top + r.height / 2 - size / 2 - y) * k;
  ball.style.width = ball.style.height = `${size}px`;
  ball.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  paintBall(ball, now / 190);
}
const clampSize = (v) => Math.max(26, Math.min(v, 76));
requestAnimationFrame(frame);

// O menu usa a mesma medida de pixel do desenho da abertura (titleView, em title-scene.js)
function measure() {
  const portrait = innerWidth / innerHeight < 1.15;
  const cell = portrait ? innerWidth / 98 : Math.min(innerWidth / 156, innerHeight / 95);
  root.style.setProperty("--cell", `${cell}px`);
  root.classList.toggle("portrait", portrait);
}
measure();
addEventListener("resize", measure);

// Nomes e títulos numa linha só: o CSS diminui a letra conforme --n, a largura do texto em letras comuns
const WIDTHS = { M: 1.3, W: 1.3, N: 1.15, I: 0.45, " ": 0.6, ".": 0.45, "!": 0.45 };
export const textLength = (text) => [...text.toUpperCase()].reduce((n, c) => n + (WIDTHS[c] ?? 1), 0);
for (const id of ["n0", "n1", "big"]) {
  const el = $(id);
  const count = () => el.style.setProperty("--n", Math.max(4, textLength(el.textContent)).toFixed(1));
  new MutationObserver(count).observe(el, { childList: true, characterData: true, subtree: true });
  count();
}

// Setas e Enter no menu inicial, como num fliperama
addEventListener("keydown", (e) => {
  if (context() !== $("modes") || e.target.type === "range") return;
  const items = [...$("modes").children];
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (step) {
    e.preventDefault();
    items[(items.indexOf(active) + step + items.length) % items.length].focus();
  } else if (e.key === "Enter" && !e.repeat && document.activeElement === document.body) active?.click();
});
