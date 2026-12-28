// Painel de testes de poderes e músicas: só existe no "npm run dev" (main.js não o carrega no site publicado).
// F2 abre e fecha; no celular, três toques na bola do nome BATE BOLAS ou, na partida, na bola da logo ou no placar. As opções ligadas continuam valendo com o painel fechado.
import { S } from "../state.js";
import {
  ACTS,
  GOAL,
  H,
  OPPONENTS,
  PASSIVE,
  PAYBACK,
  ORB_LIFE,
  POWERS,
  POWER_TIME,
  TURBO,
  W,
} from "../config.js";
import { isFalling, jumpToAct } from "../game/acts.js";
import { finishMatch, scorePoint } from "../game/engine.js";
import { startMatch } from "../game/match.js";
import { collectOrb, gainPermanent, resetPowers } from "../game/powers.js";
import { hasGolden, isActive, isExtreme, playerName, powerKinds } from "../game/rules.js";
import { CAMPAIGN_MUSIC } from "../music-campaign.js";
import { sendBall } from "../online.js";
import { announce } from "../ui/hud.js";
import { logoBall } from "../ui/logo.js";
import { enterMode, showOpponent, showScreen } from "../ui/screens.js";
import { titleBall } from "../ui/title-scene.js";
import { $, save } from "../utils.js";

// noScore é lido em scorePoint (engine.js); song, em music.js ("" deixa o jogo escolher a música)
S.dev = { side: 0, keep: false, noScore: false, song: "" };

// Vem da lista do jogo: uma música nova em music-campaign.js aparece aqui sozinha
const SONGS = [
  ["", "Automática"],
  ["tema", "Tema"],
  ...Object.keys(CAMPAIGN_MUSIC).map((key) => [
    key,
    // as três músicas do último oponente levam o número da fase
    ACTS.some((a) => a.m === key)
      ? `${OPPONENTS.at(-1).n} ${ACTS.findIndex((a) => a.m === key) + 1}`
      : (OPPONENTS.find((o) => o.m === key)?.n ?? "CAMPEÃO"),
  ]),
];

const isGuest = () => !!S.net && S.net.my === 1;

const canUse = () => !isGuest() && (S.phase === "play" || S.phase === "pause");

export function givePower(k, w) {
  if (!canUse()) return;
  if (k === "golden") {
    S.orb = { x: W / 2, y: H / 2, k, life: ORB_LIFE };
    collectOrb(w);
    return;
  }
  if (isExtreme()) {
    // gainPermanent acelera a bola na hora: com o turbo já ativo, aceleraria de novo
    if (k === "turbo" && isActive("turbo")) return;
    gainPermanent(k, w);
  } else {
    S.orb = null;
    S.power = { k, t: POWER_TIME, spin: 0, w };
  }
  announce(`${playerName(w)}: ${POWERS[k].n}`);
}

export function pickSong(key) {
  S.dev.song = key;
  // quem escolhe uma música quer ouvi-la: o botão Música do jogo também religa o Som
  if (key && !(S.music && S.sound)) $("music").click();
}

export function clearPowers() {
  if (!canUse()) return;
  if (isActive("turbo")) {
    S.ball.vx /= TURBO;
    S.ball.vy /= TURBO;
  }
  resetPowers();
  if (S.net) sendBall();
}

// Pular oponente: só na campanha, e não durante a explosão do último
const canSkip = () => S.mode === "camp" && S.screen === "game" && !S.blown;
const onScreen = () => OPPONENTS.findIndex((o) => o.m === S.rival);

function winNow() {
  startMatch();
  jumpToAct(ACTS.length);
  S.score = [GOAL, 0];
  finishMatch(0);
}

// Vale como vitória sobre o oponente que está na tela, mesmo no meio da partida ou depois de uma derrota
export function skipOpponent() {
  if (!canSkip()) return;
  S.leaving = false;
  const next = onScreen() + 1;
  if (next >= OPPONENTS.length) {
    S.stage = next - 1;
    winNow();
    return;
  }
  S.stage = next;
  save("bb-camp2", next);
  showOpponent();
}

// Vai para uma fase do último oponente, de qualquer lugar, sem mexer no progresso da campanha
export function playAct(n) {
  const { stage } = S;
  if (!(S.act && S.phase === "play")) {
    showScreen("home");
    S.stage = OPPONENTS.length - 1;
    enterMode("camp");
    startMatch();
    save("bb-camp2", stage);
  }
  jumpToAct(n);
}

// Ganha a fase na hora, para ver a passagem
export function winAct() {
  if (!S.act || S.cut || S.phase !== "play") return;
  S.score[0] = GOAL - 1;
  scorePoint(0);
}

// Perde a partida da campanha na hora, para ver a explosão e a tela de derrota
export function loseNow() {
  if (S.mode !== "camp" || S.phase !== "play" || S.cut) return;
  S.score[1] = GOAL;
  finishMatch(1);
}

// A passiva do oponente (os quatro primeiros) vem na próxima rebatida do jogador, qualquer que seja o placar.
// Na última fase do JOSÉLIO, faz um ponto: cada um traz a próxima passiva contra ele, e o último, o golpe final
export function readyPassive() {
  if (S.mode !== "camp" || S.phase !== "play") return;
  if (isFalling()) {
    if (S.cut) return;
    S.countdown = 0;
    S.score[0] = Math.max(S.score[0], PAYBACK.from - 1);
    return scorePoint(0);
  }
  S.score[0] = Math.max(S.score[0], PASSIVE.from);
  S.passiveTime = PASSIVE.every;
}

// Pula para o instante em que o último oponente perde, sem mexer no progresso da campanha
export function beatLast() {
  const { stage } = S;
  showScreen("home"); // sai do ONLINE, se for o caso
  S.stage = OPPONENTS.length - 1;
  enterMode("camp");
  winNow();
  S.stage = stage;
  save("bb-camp2", stage);
}

// O espaço da direita fica reservado: a quadra encolhe em vez de ficar embaixo do painel
const style = document.createElement("style");
style.textContent = `
body:has(#dev:not([hidden])) { padding-right: 236px; }
#dev { position: fixed; z-index: 10; top: 8px; right: 8px; width: 220px; max-height: calc(100dvh - 16px); overflow-y: auto;
  display: grid; gap: 6px; padding: 10px; border: 3px solid var(--ink); background: var(--bg);
  font-size: 14px; line-height: 1.2; user-select: none; }
#dev p { margin: 0; }
#dev div { display: grid; gap: 4px; }
#dev .side { grid-template-columns: 1fr 1fr; }
#dev button { min-height: 30px; padding: 2px 8px; border-width: 2px; }
#dev button:disabled { opacity: 0.4; cursor: default; }
#dev .top { position: sticky; top: -10px; z-index: 1; display: flex; align-items: center; justify-content: space-between;
  margin: -10px -10px 0; padding: 8px 10px; background: var(--bg); border-bottom: 2px solid var(--ink); }
/* rola com o dedo sem arrastar a página, e três toques na bola não dão zoom */
#dev { overscroll-behavior: contain; touch-action: pan-y; }
#home, #area { touch-action: manipulation; }
@media (pointer: coarse), (max-width: 560px), (max-height: 500px) {
  #dev { font-size: 16px; gap: 10px; }
  #dev div:not(.top) { gap: 8px; }
  #dev button { min-height: 44px; }
}
/* deitado: a coluna é estreita, e os nomes longos precisam caber */
@media (max-height: 500px) {
  #dev { font-size: 14px; }
  #dev .side button { padding-inline: 2px; }
  body:has(#dev:not([hidden])) #area { --court: min((100dvh - 56px - var(--below)) * 1.6, 100vw - 252px) !important; }
}
/* celular em pé: folha embaixo, na largura toda, para a quadra continuar à vista e do mesmo tamanho */
@media (orientation: portrait) and (max-width: 760px) {
  body:has(#dev:not([hidden])) { padding-right: 0; }
  #dev { top: auto; bottom: 0; left: 0; right: 0; width: auto; max-height: 50dvh; }
}
`;
document.head.append(style);

const panel = document.createElement("aside");
panel.id = "dev";
panel.hidden = true;
panel.setAttribute("aria-label", "Painel de testes");
document.body.append(panel);

const button = (data, text, pressed) =>
  `<button type="button" tabindex="-1" ${data}${pressed === undefined ? "" : ` aria-pressed="${pressed}"`}${
    canUse() || pressed !== undefined ? "" : " disabled"
  }>${text}</button>`;

let shown = ""; // o que já está na tela, para só refazer os botões quando algo mudar

export function renderPanel() {
  const { side, keep, noScore, song } = S.dev;
  const html = `<div class="top"><b>Testes (F2)</b><button type="button" tabindex="-1" data-close>Fechar</button></div>
<p>${isGuest() ? "Só quem criou a sala pode usar." : canUse() ? "Quem recebe:" : "Comece uma partida para usar."}</p>
<div class="side">${button('data-side="0"', "Esquerda", side === 0)}${button('data-side="1"', "Direita", side === 1)}</div>
<div>${[...powerKinds(), ...(hasGolden() ? ["golden"] : [])].map((k) => button(`data-k="${k}"`, `${POWERS[k].s} · ${POWERS[k].n}`)).join("")}</div>
<div>${button('data-opt="keep"', "Poder não acaba", keep)}${button('data-opt="noScore"', "Sem pontos", noScore)}</div>
${button("data-clear", "Limpar poderes")}
<p><b>Música em loop</b></p>
<div class="side">${SONGS.map(([key, name]) => button(`data-song="${key}"`, name, song === key)).join("")}</div>
<p><b>Campanha</b></p>
<button type="button" tabindex="-1" data-skip${canSkip() ? "" : " disabled"}>Pular ${canSkip() ? OPPONENTS[onScreen()].n : "oponente"}</button>
<div class="side">${ACTS.map((_, i) => button(`data-act="${i + 1}"`, `Fase ${i + 1}`, S.act === i + 1)).join("")}${button("data-win", "Vencer fase", false)}</div>
${button("data-passive", "Passiva agora", false)}
${button("data-last", `Vencer ${OPPONENTS.at(-1).n}`, false)}
${button("data-lose", "Perder agora", false)}
${button("data-final", "Ver o final da campanha", false)}`;
  if (shown === html) return;
  panel.innerHTML = shown = html;
}

// Sem isto o clique tira o foco da quadra, e o espaço apertaria o botão em vez de pausar
panel.addEventListener("mousedown", (e) => e.preventDefault());

panel.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { side, k, opt, clear, song, final, last, skip, act, win, passive, close, lose } = b.dataset;
  if (close !== undefined) togglePanel();
  else if (side) S.dev.side = +side;
  else if (k) givePower(k, S.dev.side);
  else if (opt) S.dev[opt] = !S.dev[opt];
  else if (clear !== undefined) clearPowers();
  else if (song !== undefined) pickSong(song);
  else if (skip !== undefined) skipOpponent();
  else if (act) playAct(+act);
  else if (win !== undefined) winAct();
  else if (passive !== undefined) readyPassive();
  else if (last !== undefined) beatLast();
  else if (lose !== undefined) loseNow();
  else if (final !== undefined) showScreen("champ");
  renderPanel();
});

// O jogo usa o dedo na tela toda para mover a barra e, na partida, não deixa rolar: no painel, nada disso vale
for (const type of ["pointerdown", "touchmove"])
  panel.addEventListener(type, (e) => e.stopPropagation(), { passive: true });

export function togglePanel() {
  panel.hidden = !panel.hidden;
  renderPanel();
}

addEventListener("keydown", (e) => {
  if (e.key !== "F2") return;
  e.preventDefault();
  if (!e.repeat) togglePanel();
});

// ----- Três toques na bola ou no placar -----
const TAPS = 3;
const TAP_TIME = 1000; // milissegundos do primeiro ao último toque
const TAP_SIZE = 48; // lado mínimo da área de toque, em pixels da tela

// Onde os toques valem agora: a bola do nome, com o menu já aberto; na partida, a bola da logo e o placar,
// que é o que sobra com o celular deitado
function tapAreas() {
  if (document.querySelector("dialog[open]")) return [];
  const area = (canvas, ball) => {
    const r = canvas.getBoundingClientRect();
    const reach = ball.r * r.width;
    return {
      x: r.left + ball.x * r.width,
      y: r.top + ball.y * r.height,
      w: reach,
      h: reach,
      shown: r.width > 0,
    };
  };
  if (S.screen === "home" && $("home").dataset.step === "menu")
    return [area($("title"), titleBall(innerWidth, innerHeight))];
  if (S.screen !== "game") return [];
  const r = $("score").getBoundingClientRect();
  const score = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width / 2, h: r.height / 2 };
  return [area($("logo"), logoBall()), { ...score, shown: r.width > 0 }].filter((a) => a.shown);
}
const isInside = ({ clientX, clientY }) =>
  tapAreas().some(
    ({ x, y, w, h }) =>
      Math.abs(clientX - x) <= Math.max(TAP_SIZE / 2, w) &&
      Math.abs(clientY - y) <= Math.max(TAP_SIZE / 2, h),
  );

let taps = [];
let swallowUntil = 0;

addEventListener(
  "pointerdown",
  (e) => {
    swallowUntil = 0;
    if (e.button !== 0 || e.target.closest?.("button, input, #dev") || !isInside(e)) {
      taps = [];
      return;
    }
    const now = performance.now();
    taps = [...taps, now].slice(-TAPS);
    if (taps.length < TAPS || now - taps[0] >= TAP_TIME) return;
    taps = [];
    swallowUntil = now + 700;
    togglePanel();
  },
  true,
);
// O painel abre ou fecha debaixo do dedo: o clique que vem depois do terceiro toque não pode cair num botão
addEventListener(
  "click",
  (e) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);

// A cada quadro: segura o tempo do poder e acompanha a troca de modo, de fase e de sala
export function tickPanel() {
  if (S.dev.keep && S.power && !isGuest()) S.power.t = POWER_TIME;
  if (!panel.hidden) renderPanel();
}

function loop() {
  tickPanel();
  requestAnimationFrame(loop);
}
loop();
