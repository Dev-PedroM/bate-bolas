// A luta em fases do último oponente (ACTS, em config.js) e as cenas de passagem entre elas.
// S.act é a fase atual (1, 2 ou 3; 0 nas outras partidas) e S.cut, a cena que está passando: { kind, t }.
// Em toda luta nova, também ao tentar novamente, ninguém avisa que há mais de uma fase: vencer a primeira parece o fim
// da campanha, com explosão e cena do campeão, até o flash da foto trazer o jogador de volta. Os sets só aparecem
// depois do raio.
import { S } from "../state.js";
import { beep, boom, crumble, growl, strike, thunder } from "../audio.js";
import { ACTS, GOAL, H, LEVELS, OPPONENTS, TICK, ZAP } from "../config.js";
import { finishMatch, serve } from "../game/engine.js";
import { resetPowers } from "../game/powers.js";
import { playerName } from "../game/rules.js";
import { markSeen } from "../game/seen.js";
import { startMatch } from "../game/match.js";
import { fadeFromBlack, whiteOut } from "../ui/acts-view.js";
import { startFinale } from "../ui/finale.js";
import { restartMusic } from "../music.js";
import { announce, renderSets } from "../ui/hud.js";
import { enterMode, showScreen } from "../ui/screens.js";
import { applyTheme } from "../ui/theme.js";
import { $, clamp, load, safeNumber, save } from "../utils.js";

// Instantes das cenas, em segundos. volta: fase 1 para a 2, depois da vitória falsa; queda: fase 2 para a 3; golpe:
// depois do último ponto, o aviso do raio, quando ele cai e a explosão
export const T = {
  volta: { monta: 0.8, tremor: 2.2, dissolve: 4.2, virada: 7.2, fim: 9.5 },
  queda: { tremor: 0.5, virada: 1.7, fim: 4.6 },
  // de volta da derrota: a barra do jogador se refaz e, em algumas vezes, o JOSÉLIO fala a partir de "fala"; "lida" é o tempo para ler
  renasce: { monta: 0.5, tremor: 2, fim: 2.5, fala: 2.3, lida: 2 },
  golpe: { aviso: 0.6, raio: 2.2, fim: 3 },
};

const bossActs = () => (S.mode === "camp" && OPPONENTS[S.stage]?.acts ? ACTS : null);

function clearZap() {
  S.zapTime = S.stun = 0;
  S.zapY = null;
}

// Troca os números, zera o placar e guarda os sets já vencidos
function setAct(n) {
  const o = OPPONENTS[S.stage];
  S.act = n;
  S.actTime = 0;
  clearZap();
  S.payback = null;
  S.cfg = { ...LEVELS[o.lv], ...o.x, ...ACTS[n - 1].x };
  S.score = [0, 0];
  S.sets = [n - 1, 0];
  S.trail = [];
}

// Chamado em toda partida nova: só o último oponente tem fases
export function firstAct() {
  S.cut = null;
  S.fake = false;
  S.act = 0;
  S.payback = null;
  clearZap();
  if (bossActs()) setAct(1);
  renderSets();
}

// O jogador venceu a fase. Devolve false nas partidas sem fases, que acabam na hora
export function endAct() {
  if (!S.act) return false;
  S.ball.vx = S.ball.vy = 0;
  S.trail = [];
  S.orb = S.power = S.decoy = null;
  clearZap();
  S.permanent = {}; // a barra rachada se fecha antes de se desfazer
  if (isFalling()) S.cut = { kind: "golpe", t: 0 };
  else if (S.act === 1) fakeVictory();
  else S.cut = { kind: "queda", t: 0 };
  return true;
}

// Igual à vitória de verdade (finishMatch, em engine.js), mas sem mexer no progresso da campanha
function fakeVictory() {
  S.fake = true;
  S.phase = "end";
  S.winner = 0;
  S.permanent = {};
  S.golden = false;
  applyTheme();
  announce(`Você venceu ${playerName(1)}!`);
  startFinale();
}

// O flash da foto estourou (champion.js): a festa era mentira
export function comeBack() {
  S.fake = false;
  markSeen(S.rival);
  showScreen("game");
  applyTheme();
  S.phase = "play";
  S.countdown = 0;
  S.cut = { kind: "volta", t: 0 };
  $("pause").disabled = false;
  $("court").focus({ preventScroll: true });
  whiteOut();
}

// Na primeira nova tentativa ele manda desistir; depois, a cada TAUNT_EVERY, sorteia uma das provocações, sem repetir
// até todas saírem. A conta e as que já saíram ficam salvas no aparelho
export const TAUNT_EVERY = 2;
export const TAUNTS = [
  "FRACO",
  "LENTO",
  "PREVISÍVEL",
  "PATÉTICO",
  "OUTRA VEZ...",
  "AINDA AQUI?",
  "Eu sou o fim da linha",
  "Você sabe que não consegue",
  "{n} vezes e contando...",
  "Esperava mais",
  "Treine mais",
  "Esse é seu fim",
  "Quer uma ajuda?",
];
function nextTaunt() {
  const tries = Math.floor(safeNumber(load("bb-retries", 0), 0, 99998)) + 1;
  save("bb-retries", tries);
  if (tries === 1) return LINES.quit;
  if ((tries - 1) % TAUNT_EVERY) return null;
  const saved = load("bb-taunts", []);
  let used = Array.isArray(saved) ? saved : [];
  let left = TAUNTS.filter((line) => !used.includes(line));
  if (!left.length) {
    // todas já saíram: recomeça, sem repetir logo a última
    left = TAUNTS.filter((line) => line !== used.at(-1));
    used = [];
  }
  const line = left[Math.floor(Math.random() * left.length)];
  save("bb-taunts", [...used, line]);
  return line.replace("{n}", tries);
}

// Tentar de novo, na tela de derrota: a luta recomeça da primeira fase, e a barra que explodiu volta a se juntar
export function rebirth() {
  enterMode("camp");
  startMatch();
  S.countdown = 0;
  S.cut = { kind: "renasce", t: 0, line: nextTaunt() };
  fadeFromBlack();
}

// Muda a fase. Da primeira para a segunda, por trás do clarão de um raio; da segunda para a última, em silêncio
function turn() {
  setAct(S.act + 1);
  resetPowers();
  if (!isFalling()) {
    S.thunderAt = performance.now();
    thunder();
  }
  renderSets();
  const left = ACTS.length - S.act + 1;
  announce(left > 1 ? `Ainda não acabou: faltam ${left} sets` : `${LINES.fall} Último set`);
}

// Painel de testes: começa direto na fase n
export function jumpToAct(n) {
  if (!S.act) return;
  S.cut = null;
  setAct(n);
  resetPowers();
  renderSets();
  serve(-1);
  restartMusic();
}

// Anda com a cena de passagem
export function tickCut(dt) {
  const { kind, t } = S.cut;
  const times = T[kind];
  const now = (S.cut.t = t + dt);
  const at = (moment) => t < moment && now >= moment;
  if (kind === "golpe") {
    // o último ponto foi feito, mas quem acaba com ele é o próprio raio
    if (at(times.aviso)) beep(180, 0.12);
    if (at(times.raio)) {
      strike();
      announce(`O raio do ${playerName(1)} voltou contra ele!`);
    }
    if (now < times.fim) return;
    S.cut = null;
    return finishMatch(0);
  }
  if (kind === "renasce") {
    const { line } = S.cut;
    if (at(times.monta)) crumble(times.tremor - times.monta);
    if (line && at(times.fala)) {
      growl(1);
      announce(line);
    }
    if (now < (line ? times.fala + typingTime(line) + times.lida : times.fim)) return;
    S.cut = null;
    S.countdown = 3 * TICK;
    return beep(440, 0.08);
  }
  if (at(times.monta)) crumble(times.tremor - times.monta);
  if (at(times.tremor)) growl(times.virada - times.tremor);
  if (at(times.dissolve)) crumble(times.virada - times.dissolve);
  if (at(times.virada)) turn();
  if (now < times.fim) return;
  S.cut = null;
  S.rightY = clamp(S.rightY, S.cfg.pc / 2, H - S.cfg.pc / 2);
  serve(-1);
  S.delay = 0;
  S.countdown = 3 * TICK;
  beep(440, 0.08);
}

// Silêncio desde o último ponto até o raio
export const isMuted = () => !!S.cut && S.cut.t < T[S.cut.kind].virada;
export const actSong = () => (S.act ? ACTS[S.act - 1].m : S.rival);
export const isFalling = () => S.act === ACTS.length;

// Última fase: ele se arrasta. Para os sete pontos caberem na música, a barra dele cansa conforme demora a sair o
// próximo ponto, e recupera um pouco do fôlego quando os pontos saem depressa demais
const lateBy = () => S.actTime - (S.score[0] + 0.5) * ACTS.at(-1).pace;
export function weakSpeed() {
  const { slow, tired, fresh, rush } = ACTS.at(-1);
  const late = lateBy();
  return clamp(slow - late * (late < 0 ? rush : 22), tired, fresh);
}

// Ferido, ele erraria demais, e a luta acabaria antes da música: enquanto ela está adiantada, ele mira com cuidado
export const isHolding = () => isFalling() && lateBy() < 0;

// Raio do JOSÉLIO: mira onde o jogador está quando a linha começa a piscar e cai ali mesmo. Quem ficou no lugar
// para por um instante. Vale o tamanho normal da barra, para a Barra miragem não virar um alvo impossível
export function tickZap(dt) {
  if (!S.act || isFalling()) return;
  S.zapTime += dt;
  if (S.zapY === null && S.zapTime >= ZAP.every - ZAP.warn) {
    S.zapY = S.leftY;
    beep(180, 0.12);
  }
  if (S.zapTime < ZAP.every) return;
  if (Math.abs(S.leftY - S.zapY) <= S.cfg.me / 2) S.stun = ZAP.stun;
  S.zapped = { y: S.zapY, at: performance.now() };
  S.zapY = null;
  S.zapTime -= ZAP.every;
  strike();
}

// O que o JOSÉLIO diz na primeira nova tentativa do jogador, ao cair para a última fase, e quando falta um ponto para ele perder
export const LINES = { quit: "DESISTA", fall: "Impossível...", last: "Não..." };

// As falas aparecem letra por letra, com as reticências mais devagar: quantas letras já saíram, e quanto tempo leva
const LETTERS = 14; // por segundo
const DOTS = 3.5;
const wordOf = (text) => text.replace(/\.+$/, "").length;
export function lettersAt(text, age) {
  const word = wordOf(text);
  const n = age * LETTERS < word ? age * LETTERS : word + (age - word / LETTERS) * DOTS;
  return Math.max(0, Math.floor(n));
}
export const typingTime = (text) => wordOf(text) / LETTERS + (text.length - wordOf(text)) / DOTS;

const LAST_WORD = 2.4; // segundos de espera antes do saque, para dar para ler

// Ponto do jogador na última fase: a tela pisca em vermelho e o cenário desaba (ui/scenery-storm.js)
export function wound() {
  if (!isFalling()) return;
  S.woundAt = performance.now();
  boom();
}
export function lastWord() {
  if (!isFalling() || S.score[0] !== GOAL - 1) return;
  S.lastWordAt = performance.now();
  S.delay = LAST_WORD;
  announce(LINES.last);
}
